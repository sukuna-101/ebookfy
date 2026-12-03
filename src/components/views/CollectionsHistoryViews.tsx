import React, { useState } from 'react';
import { Clock, FolderKanban, Play, Plus, Trash2 } from 'lucide-react';
import { dbRepo } from '../../db/ebookfyDb';
import type { Collection, HistoryEntry, Work } from '../../types/ebookfy';
import { formatObrasCount, formatRelativeDate } from '../../utils/formatters';
import { GothicFrame, WorkCoverImage } from '../common/GothicFrame';

export const HistoryView: React.FC<{
  history: HistoryEntry[];
  works: Work[];
  onClearHistory: () => void;
  onOpenReader: (work: Work) => void;
}> = ({ history, works, onClearHistory, onOpenReader }) => {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-gothic-display text-2xl font-semibold text-[#F5EFF1]">Histórico</h1>
          <p className="text-xs text-[#A89DA2]">Registro cronológico real das suas leituras</p>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#100B0E] px-3 py-2 text-xs text-[#A89DA2] hover:border-[#E5092D] hover:text-[#FF173D]"
          >
            <Trash2 className="h-3.5 w-3.5" /> Limpar histórico
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <GothicFrame className="p-8 text-center">
          <Clock className="mx-auto mb-3 h-7 w-7 text-[#E5092D]" />
          <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">
            Nenhum histórico de leitura
          </h2>
          <p className="mt-1 text-sm text-[#A89DA2]">
            Quando você abrir uma obra importada, o capítulo e a posição aparecerão aqui.
          </p>
        </GothicFrame>
      ) : (
        <div className="space-y-2.5">
          {history.map((entry) => {
            const work = works.find((w) => w.id === entry.workId);
            return (
              <div
                key={entry.id}
                className="gothic-panel flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#F5EFF1]">
                    {entry.workTitle}
                  </div>
                  <div className="text-xs text-[#A89DA2]">
                    {entry.chapterTitle} · {formatRelativeDate(entry.timestamp)} ·{' '}
                    <span className="tabular-nums text-[#FF173D]">{entry.progress}%</span>
                  </div>
                </div>

                {work && (
                  <button
                    type="button"
                    onClick={() => onOpenReader(work)}
                    className="gothic-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium"
                  >
                    <Play className="h-3.5 w-3.5" /> Retomar
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const CollectionsView: React.FC<{
  collections: Collection[];
  works: Work[];
  onCollectionsChanged: () => void;
  onOpenReader: (work: Work) => void;
}> = ({ collections, works, onCollectionsChanged, onOpenReader }) => {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await dbRepo.saveCollection({
      id: crypto.randomUUID(),
      name: name.trim(),
      description: desc.trim(),
      createdAt: Date.now(),
    });
    setName('');
    setDesc('');
    onCollectionsChanged();
  };

  const handleDelete = async (id: string) => {
    await dbRepo.deleteCollection(id);
    if (activeCollectionId === id) setActiveCollectionId(null);
    onCollectionsChanged();
  };

  const activeCol = collections.find((c) => c.id === activeCollectionId) || null;
  const colWorks = activeCol
    ? works.filter((w) => w.collectionIds.includes(activeCol.id))
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-gothic-display text-2xl font-semibold text-[#F5EFF1]">Coleções</h1>
        <p className="text-xs text-[#A89DA2]">
          Agrupe séries, sagas e leituras em pastas personalizadas
        </p>
      </div>

      <form onSubmit={handleCreate} className="gothic-panel flex flex-wrap gap-3 p-4">
        <input
          type="text"
          required
          placeholder="Nome da nova coleção..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-w-[200px] flex-1 rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm text-[#F5EFF1]"
        />
        <input
          type="text"
          placeholder="Descrição opcional..."
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          className="min-w-[200px] flex-1 rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm text-[#F5EFF1]"
        />
        <button
          type="submit"
          className="gothic-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium"
        >
          <Plus className="h-4 w-4" /> Criar coleção
        </button>
      </form>

      {collections.length === 0 ? (
        <GothicFrame className="p-8 text-center">
          <FolderKanban className="mx-auto mb-3 h-7 w-7 text-[#E5092D]" />
          <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">
            Nenhuma coleção criada
          </h2>
          <p className="mt-1 text-sm text-[#A89DA2]">
            Crie sua primeira coleção acima e associe obras através da seleção múltipla na Biblioteca.
          </p>
        </GothicFrame>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((col) => {
            const count = works.filter((w) => w.collectionIds.includes(col.id)).length;
            const isSelected = activeCollectionId === col.id;
            return (
              <div
                key={col.id}
                className={`p-4 transition ${
                  isSelected ? 'gothic-panel-crimson' : 'gothic-panel'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveCollectionId(isSelected ? null : col.id)}
                    className="text-left"
                  >
                    <h3 className="text-sm font-semibold text-[#F5EFF1]">{col.name}</h3>
                    <p className="mt-0.5 text-xs text-[#A89DA2] tabular-nums">
                      {formatObrasCount(count)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(col.id)}
                    aria-label={`Excluir coleção ${col.name}`}
                    className="rounded p-1 text-[#A89DA2] hover:text-[#FF173D]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {col.description && (
                  <p className="mt-2 line-clamp-2 text-xs text-[#A89DA2]">{col.description}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {activeCol && (
        <section className="space-y-3">
          <h2 className="font-gothic-display text-lg font-semibold text-[#F5EFF1]">
            Obras em "{activeCol.name}"
          </h2>
          {colWorks.length === 0 ? (
            <p className="text-sm text-[#A89DA2]">
              Nenhuma obra adicionada a esta coleção ainda. Use "Selecionar" na Biblioteca para
              adicionar.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {colWorks.map((w) => (
                <div key={w.id} className="gothic-panel flex items-center justify-between gap-3 p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <WorkCoverImage
                      coverFileId={w.coverFileId}
                      title={w.title}
                      format={w.format}
                      className="h-14 w-10 shrink-0 rounded"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#F5EFF1]">{w.title}</div>
                      <div className="text-xs text-[#A89DA2]">{w.category}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenReader(w)}
                    className="gothic-btn-primary rounded-lg px-3 py-1.5 text-xs"
                  >
                    Ler
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
