import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  Check,
  Download,
  Edit3,
  NotebookPen,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { dbRepo } from '../../db/ebookfyDb';
import type { Bookmark, HighlightColor, VocabEntry, Work } from '../../types/ebookfy';
import { exportBookmarksToCsv, exportBookmarksToMarkdown } from '../../utils/exportNotes';
import { formatDatePtBr } from '../../utils/formatters';
import { GothicFrame } from '../common/GothicFrame';

const COLOR_BORDER: Record<HighlightColor, string> = {
  crimson: 'border-[#E5092D]',
  amber: 'border-amber-400',
  emerald: 'border-emerald-400',
  sky: 'border-sky-400',
  violet: 'border-violet-400',
};

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface NotesViewProps {
  works: Work[];
  bookmarks: Bookmark[];
  vocab: VocabEntry[];
  onBookmarksChanged: () => Promise<void> | void;
  onVocabChanged: () => Promise<void> | void;
  onOpenReader: (work: Work) => void;
  onNotify?: (message: string) => void;
}

export const NotesView: React.FC<NotesViewProps> = ({
  works,
  bookmarks,
  vocab,
  onBookmarksChanged,
  onVocabChanged,
  onOpenReader,
  onNotify,
}) => {
  const [viewTab, setViewTab] = useState<'notes' | 'vocab'>('notes');
  const [filterText, setFilterText] = useState('');
  const [selectedWorkFilter, setSelectedWorkFilter] = useState<string>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [newWorkId, setNewWorkId] = useState<string>(works[0]?.id || '');
  const [newLabel, setNewLabel] = useState('');
  const [newNote, setNewNote] = useState('');

  const effectiveNewWorkId = works.some((w) => w.id === newWorkId) ? newWorkId : works[0]?.id || '';

  const filteredBookmarks = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return bookmarks.filter((bm) => {
      if (selectedWorkFilter !== 'all' && bm.workId !== selectedWorkFilter) return false;
      if (!q) return true;
      const work = works.find((w) => w.id === bm.workId);
      return (
        bm.label.toLowerCase().includes(q) ||
        (bm.excerpt || '').toLowerCase().includes(q) ||
        (bm.note || '').toLowerCase().includes(q) ||
        (work?.title || '').toLowerCase().includes(q)
      );
    });
  }, [bookmarks, filterText, selectedWorkFilter, works]);

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetWork = works.find((w) => w.id === effectiveNewWorkId);
    if (!targetWork || !newNote.trim()) return;
    await dbRepo.saveBookmark({
      id: crypto.randomUUID(),
      workId: targetWork.id,
      chapterId: targetWork.currentChapterId,
      page: targetWork.currentPage || 0,
      scrollOffset: targetWork.scrollOffset || 0,
      label: newLabel.trim() || `Anotação · ${targetWork.title}`,
      note: newNote.trim(),
      color: 'crimson',
      createdAt: Date.now(),
    });
    setNewLabel('');
    setNewNote('');
    await onBookmarksChanged();
    onNotify?.('Anotação salva na biblioteca local.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-gothic-display text-2xl font-semibold text-[#F5EFF1]">
            Anotações & Vocabulário
          </h1>
          <p className="text-xs text-[#A89DA2] tabular-nums">
            {bookmarks.length} destaque(s)/nota(s) · {vocab.length} palavra(s) no Vocabulário
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const md = exportBookmarksToMarkdown(bookmarks, works);
              triggerDownload('ebookfy-anotacoes.md', md, 'text/markdown;charset=utf-8');
              onNotify?.('Notas exportadas em Markdown.');
            }}
            disabled={bookmarks.length === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#100B0E] px-3 py-1.5 text-xs text-[#F5EFF1] hover:border-[#E5092D] disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5 text-[#FF173D]" /> Markdown
          </button>
          <button
            type="button"
            onClick={() => {
              const csv = exportBookmarksToCsv(bookmarks, works);
              triggerDownload('ebookfy-anotacoes.csv', csv, 'text/csv;charset=utf-8');
              onNotify?.('Notas exportadas em CSV.');
            }}
            disabled={bookmarks.length === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#100B0E] px-3 py-1.5 text-xs text-[#F5EFF1] hover:border-[#E5092D] disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5 text-[#FF173D]" /> CSV
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setViewTab('notes')}
            className={`rounded-lg border px-3.5 py-1.5 text-xs font-medium ${
              viewTab === 'notes' ? 'border-[#E5092D] bg-[#390D18] text-white' : 'border-white/10 bg-[#100B0E] text-[#A89DA2]'
            }`}
          >
            Destaques & Notas ({bookmarks.length})
          </button>
          <button
            type="button"
            onClick={() => setViewTab('vocab')}
            className={`rounded-lg border px-3.5 py-1.5 text-xs font-medium ${
              viewTab === 'vocab' ? 'border-[#E5092D] bg-[#390D18] text-white' : 'border-white/10 bg-[#100B0E] text-[#A89DA2]'
            }`}
          >
            Vocabulário ({vocab.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A89DA2]" />
            <input
              type="search"
              placeholder="Buscar..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              className="h-9 rounded-lg border border-white/15 bg-[#100B0E] pl-8 pr-3 text-xs text-[#F5EFF1]"
            />
          </div>
          {works.length > 0 && viewTab === 'notes' && (
            <select
              aria-label="Filtrar notas por obra"
              value={selectedWorkFilter}
              onChange={(e) => setSelectedWorkFilter(e.target.value)}
              className="h-9 rounded-lg border border-white/15 bg-[#100B0E] px-2.5 text-xs text-[#F5EFF1]"
            >
              <option value="all">Todas as obras</option>
              {works.map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}
            </select>
          )}
        </div>
      </div>

      {viewTab === 'vocab' ? (
        vocab.length === 0 ? (
          <GothicFrame className="p-8 text-center">
            <BookMarked className="mx-auto mb-3 h-7 w-7 text-[#E5092D]" />
            <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">Vocabulário vazio</h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-[#A89DA2]">
              Ao ler um livro, selecione uma palavra para consultar o dicionário offline e salvá-la no seu Vocabulary Builder.
            </p>
          </GothicFrame>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {vocab
              .filter((v) => !filterText.trim() || v.word.toLowerCase().includes(filterText.toLowerCase()) || v.meaning.toLowerCase().includes(filterText.toLowerCase()))
              .map((entry) => (
                <div key={entry.id} className="gothic-panel space-y-1.5 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-semibold text-[#FF173D]">{entry.word}</span>
                      <span className="ml-2 text-[10px] uppercase text-[#A89DA2]">{entry.lang}</span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await dbRepo.deleteVocabEntry(entry.id);
                        await onVocabChanged();
                      }}
                      aria-label="Remover palavra"
                      className="text-[#A89DA2] hover:text-[#FF173D]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-[#F5EFF1]/90">{entry.meaning}</p>
                  {entry.workTitle && <p className="text-[11px] text-[#A89DA2]">Obra: {entry.workTitle}</p>}
                </div>
              ))}
          </div>
        )
      ) : (
        <>
          {works.length > 0 && (
            <form onSubmit={handleCreateNote} className="gothic-panel space-y-3 p-4">
              <div className="flex flex-wrap gap-3">
                <select aria-label="Obra associada" value={effectiveNewWorkId} onChange={(e) => setNewWorkId(e.target.value)} className="min-w-[180px] flex-1 rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-xs text-[#F5EFF1]">
                  {works.map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}
                </select>
                <input type="text" placeholder="Título (opcional)" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} className="min-w-[180px] flex-1 rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-xs text-[#F5EFF1]" />
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <textarea rows={2} required placeholder="Escreva uma nota pessoal..." value={newNote} onChange={(e) => setNewNote(e.target.value)} className="flex-1 rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-xs text-[#F5EFF1]" />
                <button type="submit" className="gothic-btn-primary inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium sm:self-end">
                  <Plus className="h-4 w-4" /> Adicionar nota
                </button>
              </div>
            </form>
          )}

          {filteredBookmarks.length === 0 ? (
            <GothicFrame className="p-8 text-center">
              <NotebookPen className="mx-auto mb-3 h-7 w-7 text-[#E5092D]" />
              <p className="text-sm text-[#A89DA2]">Nenhuma anotação ou marcador salvo.</p>
            </GothicFrame>
          ) : (
            <div className="space-y-3">
              {filteredBookmarks.map((bm) => {
                const work = works.find((w) => w.id === bm.workId);
                const isEditing = editingId === bm.id;
                const borderColor = COLOR_BORDER[bm.color || 'crimson'];
                return (
                  <div key={bm.id} className="gothic-panel space-y-2.5 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#F5EFF1]">{bm.label}</div>
                        <div className="mt-0.5 text-xs text-[#A89DA2]">
                          {work ? work.title : 'Obra removida'} · {formatDatePtBr(bm.createdAt)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {work && (
                          <button type="button" onClick={() => onOpenReader(work)} className="gothic-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium">
                            <Play className="h-3 w-3" /> Abrir
                          </button>
                        )}
                        <button type="button" onClick={() => { setEditingId(bm.id); setEditingNoteText(bm.note || ''); }} aria-label="Editar anotação" className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#080607] text-[#A89DA2]">
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={async () => { await dbRepo.deleteBookmark(bm.id); await onBookmarksChanged(); }} aria-label="Remover anotação" className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#080607] text-[#A89DA2] hover:text-[#FF173D]">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {bm.excerpt && <blockquote className={`border-l-2 ${borderColor} pl-3 text-xs italic text-[#F5EFF1]/85`}>"{bm.excerpt}"</blockquote>}
                    {isEditing ? (
                      <div className="space-y-2 pt-1">
                        <textarea rows={2} value={editingNoteText} onChange={(e) => setEditingNoteText(e.target.value)} className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-xs text-[#F5EFF1]" />
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => setEditingId(null)} className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-[#A89DA2]"><X className="h-3.5 w-3.5" /> Cancelar</button>
                          <button type="button" onClick={async () => { await dbRepo.saveBookmark({ ...bm, note: editingNoteText.trim() || undefined }); setEditingId(null); await onBookmarksChanged(); }} className="gothic-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs"><Check className="h-3.5 w-3.5" /> Salvar</button>
                        </div>
                      </div>
                    ) : bm.note ? <p className="text-xs leading-relaxed text-[#F5EFF1]/90">{bm.note}</p> : null}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
