import React from 'react';
import { BookmarkPlus, Layers, Play, Sparkles, X } from 'lucide-react';
import type { SavedFilter, Work } from '../../types/ebookfy';
import type { SeriesGroup } from '../../utils/fuzzySearch';
import { WorkCoverImage } from '../common/GothicFrame';

export const SavedFiltersBar: React.FC<{
  savedFilters: SavedFilter[];
  onApplyFilter: (f: SavedFilter) => void;
  onSaveCurrent: () => void;
  onDeleteFilter: (id: string) => void;
}> = ({ savedFilters, onApplyFilter, onSaveCurrent, onDeleteFilter }) => (
  <div className="flex flex-wrap items-center gap-1.5 text-xs">
    <button
      type="button"
      onClick={onSaveCurrent}
      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#100B0E] px-2.5 py-1 text-[11px] text-[#A89DA2] hover:border-[#E5092D] hover:text-[#F5EFF1]"
    >
      <BookmarkPlus className="h-3 w-3 text-[#E5092D]" /> Salvar filtro atual
    </button>
    {savedFilters.map((f) => (
      <span
        key={f.id}
        className="inline-flex items-center gap-1 rounded-lg border border-[#650D20] bg-[#160D12] px-2.5 py-1 text-[11px] text-[#F5EFF1]"
      >
        <button type="button" onClick={() => onApplyFilter(f)} className="hover:text-[#FF173D]">
          {f.name}
        </button>
        <button
          type="button"
          onClick={() => onDeleteFilter(f.id)}
          aria-label={`Remover filtro ${f.name}`}
          className="text-[#A89DA2] hover:text-white"
        >
          <X className="h-3 w-3" />
        </button>
      </span>
    ))}
  </div>
);

export const SeriesGroupGrid: React.FC<{
  groups: SeriesGroup[];
  onOpenReader: (w: Work) => void;
  onSelectWork: (w: Work) => void;
}> = ({ groups, onOpenReader, onSelectWork }) => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {groups.map((grp) => (
      <div
        key={grp.seriesName}
        className="gothic-panel flex flex-col justify-between p-4 transition hover:border-[#E5092D]/50"
      >
        <div className="flex gap-3.5">
          <WorkCoverImage
            coverFileId={grp.coverFileId}
            title={grp.seriesName}
            format={grp.primaryWork.format}
            className="h-24 w-16 shrink-0 rounded-lg border border-white/15"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-[#FF173D]">
              <Layers className="h-3 w-3" />
              <span>Série · {grp.totalWorks} volume(s)</span>
            </div>
            <button
              type="button"
              onClick={() => onSelectWork(grp.primaryWork)}
              className="line-clamp-2 text-left text-sm font-semibold text-[#F5EFF1] hover:text-[#FF173D]"
            >
              {grp.seriesName}
            </button>
            <p className="text-xs text-[#A89DA2] tabular-nums">
              {grp.completedWorks}/{grp.totalWorks} concluído(s) · {grp.nextChapterLabel}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpenReader(grp.primaryWork)}
          className="gothic-btn-primary mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium"
        >
          <Play className="h-3.5 w-3.5" /> Abrir {grp.nextChapterLabel}
        </button>
      </div>
    ))}
  </div>
);

export const ReadingQueueStrip: React.FC<{
  recommendations: Work[];
  onOpenReader: (w: Work) => void;
}> = ({ recommendations, onOpenReader }) => {
  if (recommendations.length === 0) return null;
  return (
    <section className="gothic-panel space-y-2.5 p-4">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#F5EFF1]">
        <Sparkles className="h-3.5 w-3.5 text-[#FF173D]" />
        <span>Próximos na fila & recomendações locais</span>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {recommendations.map((w) => (
          <button
            key={w.id}
            type="button"
            onClick={() => onOpenReader(w)}
            className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#080607] p-2.5 text-left transition hover:border-[#E5092D]"
          >
            <WorkCoverImage
              coverFileId={w.coverFileId}
              title={w.title}
              format={w.format}
              className="h-12 w-9 shrink-0 rounded border border-white/15"
            />
            <div className="min-w-0">
              <div className="truncate text-xs font-medium text-[#F5EFF1]">{w.title}</div>
              <div className="truncate text-[10px] text-[#A89DA2]">
                {w.inReadingQueue ? 'Na fila Próximos' : w.series || w.category}
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};
