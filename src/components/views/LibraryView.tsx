import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  Edit3,
  FolderPlus,
  Grid,
  Heart,
  Layers,
  List,
  ListPlus,
  Play,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { dbRepo } from '../../db/ebookfyDb';
import {
  WORK_CATEGORIES,
  type Collection,
  type SavedFilter,
  type Work,
  type WorkCategory,
  type WorkStatus,
} from '../../types/ebookfy';
import { formatBytes, getStatusLabel } from '../../utils/formatters';
import {
  fuzzySearchWorks,
  groupWorksBySeries,
  recommendNextWorks,
} from '../../utils/fuzzySearch';
import { findDuplicateWorkIds } from '../../utils/libraryStats';
import { localMetrics } from '../../utils/localMetrics';
import { naturalCompare } from '../../utils/naturalSort';
import { GothicFrame, WorkCoverImage } from '../common/GothicFrame';
import { EditWorkModal } from './EditWorkModal';
import {
  ReadingQueueStrip,
  SavedFiltersBar,
  SeriesGroupGrid,
} from './LibrarySeriesAndQueue';

interface LibraryViewProps {
  title: string;
  works: Work[];
  collections: Collection[];
  savedFilters: SavedFilter[];
  initialCategoryFilter: WorkCategory | 'all';
  favoritesOnly?: boolean;
  searchQuery: string;
  showFilterBar: boolean;
  confirmBeforeDelete: boolean;
  onSelectWork: (w: Work) => void;
  onOpenReader: (w: Work) => void;
  onWorkUpdated: (w: Work) => void;
  onWorksDeleted: (ids: string[]) => void;
  onSavedFiltersChanged: () => void;
  onNavigateImport: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  title,
  works,
  collections,
  savedFilters,
  initialCategoryFilter,
  favoritesOnly = false,
  searchQuery,
  showFilterBar,
  confirmBeforeDelete,
  onSelectWork,
  onOpenReader,
  onWorkUpdated,
  onWorksDeleted,
  onSavedFiltersChanged,
  onNavigateImport,
}) => {
  const [tab, setTab] = useState<'all' | 'recent' | 'continue' | WorkStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<WorkCategory | 'all'>(initialCategoryFilter);
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'title' | 'author' | 'format' | 'progress' | 'imported'>('recent');
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'series'>('grid');
  const [multiSelect, setMultiSelect] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingWork, setEditingWork] = useState<Work | null>(null);
  const [batchCollectionId, setBatchCollectionId] = useState('');

  React.useEffect(() => {
    setCategoryFilter(initialCategoryFilter);
  }, [initialCategoryFilter]);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const w of works) {
      if (w.genre?.trim()) set.add(w.genre.trim());
      for (const t of w.tags || []) if (t.trim()) set.add(t.trim());
    }
    return Array.from(set).sort(naturalCompare);
  }, [works]);

  const duplicateIds = useMemo(() => findDuplicateWorkIds(works), [works]);
  const recommendations = useMemo(() => recommendNextWorks(works, 4), [works]);

  const filteredWorks = useMemo(() => {
    let list = favoritesOnly ? works.filter((w) => w.isFavorite) : [...works];
    if (tab === 'recent') list = list.filter((w) => w.lastReadAt !== null);
    else if (tab === 'continue') list = list.filter((w) => w.progress > 0 && w.progress < 100);
    else if (tab !== 'all') list = list.filter((w) => w.status === tab);

    if (categoryFilter !== 'all') list = list.filter((w) => w.category === categoryFilter);
    if (tagFilter !== 'all') {
      const target = tagFilter.toLowerCase();
      list = list.filter(
        (w) =>
          w.genre?.trim().toLowerCase() === target ||
          (w.tags || []).some((t) => t.trim().toLowerCase() === target)
      );
    }

    if (searchQuery.trim()) {
      const t0 = performance.now();
      list = fuzzySearchWorks(list, searchQuery);
      localMetrics.record('fuzzy_search', performance.now() - t0, searchQuery.trim(), true);
    } else {
      list.sort((a, b) => {
        if (sortBy === 'title') return naturalCompare(a.title, b.title);
        if (sortBy === 'author') return naturalCompare(a.author, b.author);
        if (sortBy === 'format') return a.format.localeCompare(b.format);
        if (sortBy === 'progress') return b.progress - a.progress;
        if (sortBy === 'imported') return b.importedAt - a.importedAt;
        return (b.lastReadAt || b.importedAt) - (a.lastReadAt || a.importedAt);
      });
    }
    return list;
  }, [categoryFilter, favoritesOnly, searchQuery, sortBy, tab, tagFilter, works]);

  const seriesGroups = useMemo(() => groupWorksBySeries(filteredWorks), [filteredWorks]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDeleteWorks = async (ids: string[]) => {
    if (ids.length === 0) return;
    if (confirmBeforeDelete && !window.confirm(`Excluir ${ids.length} obra(s) da biblioteca local?`)) return;
    for (const id of ids) await dbRepo.deleteWork(id, true);
    setSelectedIds(new Set());
    setMultiSelect(false);
    onWorksDeleted(ids);
  };

  const handleAssignBatchCollection = async () => {
    if (!batchCollectionId || selectedIds.size === 0) return;
    for (const id of selectedIds) {
      const w = works.find((item) => item.id === id);
      if (w && !w.collectionIds.includes(batchCollectionId)) {
        const updated = { ...w, collectionIds: [...w.collectionIds, batchCollectionId] };
        await dbRepo.saveWork(updated);
        onWorkUpdated(updated);
      }
    }
    setBatchCollectionId('');
    setSelectedIds(new Set());
    setMultiSelect(false);
  };

  const toggleField = async (w: Work, field: 'isFavorite' | 'inReadingQueue') => {
    const updated = { ...w, [field]: !w[field] };
    await dbRepo.saveWork(updated);
    onWorkUpdated(updated);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-gothic-display text-2xl font-semibold text-[#F5EFF1]">{title}</h1>
          <p className="text-xs text-[#A89DA2] tabular-nums">{filteredWorks.length} obra(s) exibida(s)</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => { setMultiSelect((v) => !v); setSelectedIds(new Set()); }}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium ${
              multiSelect ? 'border-[#E5092D] bg-[#390D18] text-white' : 'border-white/15 bg-[#100B0E] text-[#A89DA2]'
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5" /> <span>Selecionar</span>
          </button>

          <div className="flex rounded-lg border border-white/15 bg-[#100B0E] p-0.5">
            {([['grid', Grid, 'Grade'], ['list', List, 'Lista'], ['series', Layers, 'Séries']] as const).map(([mode, Icon, lbl]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                aria-label={`Visualização: ${lbl}`}
                title={lbl}
                className={`rounded-md p-2 ${viewMode === mode ? 'bg-[#650D20] text-white' : 'text-[#A89DA2]'}`}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {duplicateIds.size > 0 && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/35 bg-amber-950/20 px-4 py-2.5 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>Foram identificadas <strong className="tabular-nums">{duplicateIds.size}</strong> obra(s) com assinatura coincidente.</span>
        </div>
      )}

      {!favoritesOnly && works.length > 1 && <ReadingQueueStrip recommendations={recommendations} onOpenReader={onOpenReader} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {([
            ['all', 'Todas'],
            ['recent', 'Recentes'],
            ['continue', 'Continuar lendo'],
            ['not_started', 'Não iniciados'],
            ['in_progress', 'Em andamento'],
            ['completed', 'Concluídos'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[34px] rounded-lg border px-3 py-1.5 text-xs font-medium ${
                tab === id ? 'border-[#E5092D] bg-[#390D18] text-[#F5EFF1]' : 'border-white/10 bg-[#100B0E] text-[#A89DA2]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {(showFilterBar || categoryFilter !== 'all' || tagFilter !== 'all') && (
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Filtrar por categoria" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value as WorkCategory | 'all')} className="rounded-lg border border-white/15 bg-[#100B0E] px-3 py-1.5 text-xs text-[#F5EFF1]">
              <option value="all">Todas categorias</option>
              {WORK_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {availableTags.length > 0 && (
              <select aria-label="Filtrar por etiqueta" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} className="rounded-lg border border-white/15 bg-[#100B0E] px-3 py-1.5 text-xs text-[#F5EFF1]">
                <option value="all">Gêneros/Tags</option>
                {availableTags.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            )}
            <select aria-label="Ordenar obras" value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="rounded-lg border border-white/15 bg-[#100B0E] px-3 py-1.5 text-xs text-[#F5EFF1]">
              <option value="recent">Leitura recente</option>
              <option value="title">Título (Natural)</option>
              <option value="author">Autor</option>
              <option value="format">Formato</option>
              <option value="progress">Progresso</option>
              <option value="imported">Importação</option>
            </select>
          </div>
        )}
      </div>

      {works.length > 0 && (
        <SavedFiltersBar
          savedFilters={savedFilters}
          onApplyFilter={(f) => {
            setTab(f.tab);
            setCategoryFilter(f.category);
            setTagFilter(f.tag);
            setSortBy(f.sortBy);
          }}
          onSaveCurrent={async () => {
            const label = categoryFilter !== 'all' ? categoryFilter : tab === 'all' ? 'Personalizado' : tab;
            await dbRepo.saveFilter({
              id: crypto.randomUUID(),
              name: `${label}${tagFilter !== 'all' ? ` · ${tagFilter}` : ''}`,
              tab,
              category: categoryFilter,
              tag: tagFilter,
              sortBy,
              createdAt: Date.now(),
            });
            onSavedFiltersChanged();
          }}
          onDeleteFilter={async (id) => {
            await dbRepo.deleteSavedFilter(id);
            onSavedFiltersChanged();
          }}
        />
      )}

      {multiSelect && selectedIds.size > 0 && (
        <div className="gothic-panel-crimson flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
          <span className="font-medium text-[#F5EFF1]">{selectedIds.size} obra(s) selecionada(s)</span>
          <div className="flex flex-wrap items-center gap-2">
            {collections.length > 0 && (
              <>
                <select aria-label="Escolher coleção" value={batchCollectionId} onChange={(e) => setBatchCollectionId(e.target.value)} className="rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5 text-[#F5EFF1]">
                  <option value="">Coleção...</option>
                  {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <button type="button" disabled={!batchCollectionId} onClick={() => void handleAssignBatchCollection()} className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#100B0E] px-3 py-1.5 disabled:opacity-40">
                  <FolderPlus className="h-3.5 w-3.5" /> Aplicar
                </button>
              </>
            )}
            <button type="button" onClick={() => void handleDeleteWorks([...selectedIds])} className="inline-flex items-center gap-1 rounded-lg bg-[#650D20] px-3 py-1.5 text-white hover:bg-[#E5092D]">
              <Trash2 className="h-3.5 w-3.5" /> Excluir
            </button>
          </div>
        </div>
      )}

      {filteredWorks.length === 0 ? (
        <GothicFrame className="p-8 text-center">
          <p className="font-gothic-display text-lg font-semibold text-[#F5EFF1]">
            {works.length === 0 ? 'Nenhuma obra importada ainda.' : 'Nenhuma obra corresponde aos filtros atuais.'}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#A89DA2]">
            {works.length === 0 ? 'Importe ZIP, CBZ, CBR, EPUB, FB2, MOBI, PDF, DOCX, TXT ou pastas para montar sua biblioteca.' : 'Limpe os filtros ou importe novos arquivos.'}
          </p>
          {works.length === 0 && (
            <button type="button" onClick={onNavigateImport} className="gothic-btn-primary mt-5 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium">
              <Upload className="h-4 w-4" /> Importar arquivos
            </button>
          )}
        </GothicFrame>
      ) : viewMode === 'series' ? (
        <SeriesGroupGrid groups={seriesGroups} onOpenReader={onOpenReader} onSelectWork={onSelectWork} />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredWorks.map((work) => (
            <div key={work.id} className="gothic-panel flex flex-col justify-between p-4 transition hover:border-[#E5092D]/50">
              <div className="flex gap-3.5">
                <button type="button" onClick={() => (multiSelect ? toggleSelect(work.id) : onSelectWork(work))} className="relative shrink-0 text-left">
                  <WorkCoverImage coverFileId={work.coverFileId} title={work.title} format={work.format} className="h-28 w-20 rounded-lg border border-white/15" />
                  {multiSelect && (
                    <span className="absolute left-1.5 top-1.5 rounded bg-black/80 p-1 text-[#FF173D]">
                      {selectedIds.has(work.id) ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                    </span>
                  )}
                </button>
                <div className="min-w-0 flex-1 space-y-1">
                  <button type="button" onClick={() => onSelectWork(work)} className="line-clamp-2 text-left text-sm font-semibold text-[#F5EFF1] hover:text-[#FF173D]">
                    {work.title}
                  </button>
                  <p className="truncate text-xs text-[#A89DA2]">{work.author}</p>
                  <p className="truncate text-xs text-[#A89DA2]">{work.category} · {work.format.toUpperCase()}</p>
                  <p className="tabular-nums text-[11px] text-[#A89DA2]">{work.totalChapters} cap. · {getStatusLabel(work.status)}</p>
                  {work.series && <p className="truncate text-[11px] text-[#FF173D]">{work.series}{work.seriesNumber ? ` #${work.seriesNumber}` : ''}</p>}
                </div>
              </div>
              <div className="mt-4 space-y-2.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-[#650D20] to-[#FF173D]" style={{ width: `${work.progress}%` }} />
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => onOpenReader(work)} className="gothic-btn-primary inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-medium">
                    <Play className="h-3.5 w-3.5" /> {work.progress > 0 ? 'Continuar' : 'Ler'}
                  </button>
                  <button type="button" onClick={() => void toggleField(work, 'inReadingQueue')} aria-label="Fila Próximos" title="Fila Próximos" className={`flex h-9 w-9 items-center justify-center rounded-lg border ${work.inReadingQueue ? 'border-[#E5092D] bg-[#390D18] text-[#FF173D]' : 'border-white/10 bg-[#080607] text-[#A89DA2]'}`}>
                    <ListPlus className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => void toggleField(work, 'isFavorite')} aria-label={`Favoritar ${work.title}`} className={`flex h-9 w-9 items-center justify-center rounded-lg border ${work.isFavorite ? 'border-[#E5092D] bg-[#390D18] text-[#FF173D]' : 'border-white/10 bg-[#080607] text-[#A89DA2]'}`}>
                    <Heart className={`h-3.5 w-3.5 ${work.isFavorite ? 'fill-current' : ''}`} />
                  </button>
                  <button type="button" onClick={() => setEditingWork(work)} aria-label={`Editar ${work.title}`} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#080607] text-[#A89DA2] hover:text-[#F5EFF1]">
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => void handleDeleteWorks([work.id])} aria-label={`Excluir ${work.title}`} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#080607] text-[#A89DA2] hover:text-[#FF173D]">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {filteredWorks.map((work) => (
            <div key={work.id} className="gothic-panel flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <WorkCoverImage coverFileId={work.coverFileId} title={work.title} format={work.format} className="h-14 w-10 shrink-0 rounded border border-white/15" />
                <div className="min-w-0">
                  <button type="button" onClick={() => onSelectWork(work)} className="truncate text-left text-sm font-semibold text-[#F5EFF1] hover:text-[#FF173D]">{work.title}</button>
                  <p className="text-xs text-[#A89DA2]">{work.author} · {work.category} · {work.format.toUpperCase()} · {formatBytes(work.totalBytes)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="tabular-nums text-xs text-[#A89DA2]">{work.progress}%</span>
                <button type="button" onClick={() => onOpenReader(work)} className="gothic-btn-primary rounded-lg px-3.5 py-2 text-xs font-medium">Ler</button>
                <button type="button" onClick={() => setEditingWork(work)} aria-label={`Editar ${work.title}`} className="rounded-lg border border-white/10 p-2 text-[#A89DA2]"><Edit3 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editingWork && <EditWorkModal work={editingWork} onClose={() => setEditingWork(null)} onSaved={(updated) => { onWorkUpdated(updated); setEditingWork(null); }} />}
    </div>
  );
};
