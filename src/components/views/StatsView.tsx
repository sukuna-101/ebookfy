import React, { useMemo } from 'react';
import { Award, BarChart3, BookOpen, Flame, Target } from 'lucide-react';
import type {
  Bookmark,
  HistoryEntry,
  ReadingGoalsConfig,
  ReadingSession,
  Work,
} from '../../types/ebookfy';
import { computeStreaksAndAchievements, getLocalDateKey } from '../../utils/exportNotes';
import { formatBytes, formatObrasCount } from '../../utils/formatters';
import { computeLibraryStatistics } from '../../utils/libraryStats';
import { GothicFrame } from '../common/GothicFrame';

interface StatsViewProps {
  works: Work[];
  bookmarks: Bookmark[];
  history: HistoryEntry[];
  sessions: ReadingSession[];
  goals: ReadingGoalsConfig;
  onNavigateImport: () => void;
}

export const StatsView: React.FC<StatsViewProps> = ({
  works,
  bookmarks,
  history,
  sessions,
  goals,
  onNavigateImport,
}) => {
  const stats = useMemo(
    () => computeLibraryStatistics(works, bookmarks, history),
    [works, bookmarks, history]
  );

  const summary = useMemo(
    () => computeStreaksAndAchievements(sessions, works, bookmarks, goals),
    [bookmarks, goals, sessions, works]
  );

  const last14Days = useMemo(() => {
    const now = Date.now();
    return Array.from({ length: 14 }, (_, i) => {
      const ts = now - (13 - i) * 86400000;
      const key = getLocalDateKey(ts);
      return {
        key,
        day: key.slice(8),
        active: summary.activeDateKeys.has(key),
      };
    });
  }, [summary.activeDateKeys]);

  const maxCategoryCount = Math.max(1, ...stats.categoryBreakdown.map((c) => c.count));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-gothic-display text-2xl font-semibold text-[#F5EFF1]">
          Estatísticas, Metas & Conquistas
        </h1>
        <p className="text-xs text-[#A89DA2]">
          Métricas 100% locais baseadas exclusivamente nas suas obras e sessões reais
        </p>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total de obras', value: String(stats.totalWorks) },
          { label: 'Sequência atual', value: `${summary.currentStreakDays} dia(s)` },
          { label: 'Concluídas', value: String(stats.completedWorks) },
          { label: 'Acervo em disco', value: formatBytes(stats.totalBytes) },
        ].map((card) => (
          <GothicFrame key={card.label} className="p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#A89DA2]">{card.label}</div>
            <div className="mt-1.5 font-gothic-display text-xl font-semibold tabular-nums text-[#F5EFF1]">
              {card.value}
            </div>
          </GothicFrame>
        ))}
      </div>

      {/* Reading Goals + 14-day Streak Calendar */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GothicFrame className="space-y-3 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F5EFF1]">
            <Target className="h-4 w-4 text-[#E5092D]" />
            <span>Metas de Leitura</span>
          </div>
          {[
            { label: 'Meta diária (min)', val: summary.todayMinutes, target: goals.dailyMinutesTarget },
            { label: 'Meta semanal (páginas)', val: summary.weekPages, target: goals.weeklyPagesTarget },
            { label: 'Meta mensal (capítulos)', val: summary.monthChapters, target: goals.monthlyChaptersTarget },
          ].map((g) => {
            const pct = Math.min(100, Math.round((g.val / Math.max(1, g.target)) * 100));
            return (
              <div key={g.label} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#A89DA2]">{g.label}</span>
                  <span className="tabular-nums text-[#F5EFF1]">
                    {g.val} / {g.target} ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#650D20] to-[#FF173D]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </GothicFrame>

        <GothicFrame className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-[#F5EFF1]">
              <Flame className="h-4 w-4 text-[#FF173D]" /> Calendário (últimos 14 dias)
            </span>
            <span className="text-xs text-[#A89DA2] tabular-nums">
              Recorde: {summary.longestStreakDays} dia(s)
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2 pt-1">
            {last14Days.map((d) => (
              <div
                key={d.key}
                title={d.key}
                className={`flex h-9 items-center justify-center rounded-lg border text-xs tabular-nums ${
                  d.active
                    ? 'border-[#FF173D] bg-[#650D20] font-semibold text-white'
                    : 'border-white/10 bg-[#080607] text-[#A89DA2]'
                }`}
              >
                {d.day}
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#A89DA2]">
            Retrospectiva {summary.yearInReview.year}: {summary.yearInReview.totalMinutes} min lidos ·{' '}
            {summary.yearInReview.completedWorks} obra(s) concluída(s) · Categoria topo:{' '}
            <strong className="text-[#F5EFF1]">{summary.yearInReview.topCategory}</strong>
          </p>
        </GothicFrame>
      </div>

      {/* Achievements */}
      <GothicFrame className="space-y-3 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#F5EFF1]">
          <Award className="h-4 w-4 text-[#FF173D]" />
          <span>Conquistas Locais ({summary.unlockedAchievements.length})</span>
        </div>
        {summary.unlockedAchievements.length === 0 ? (
          <p className="text-xs text-[#A89DA2]">
            Importe e leia obras no Ebookfy para desbloquear suas primeiras conquistas locais.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {summary.unlockedAchievements.map((ach) => (
              <div key={ach.id} className="rounded-xl border border-[#650D20] bg-[#160D12] p-3 text-xs">
                <div className="font-semibold text-[#FF173D]">{ach.title}</div>
                <p className="mt-0.5 text-[#A89DA2]">{ach.description}</p>
              </div>
            ))}
          </div>
        )}
      </GothicFrame>

      {works.length === 0 ? (
        <GothicFrame crimson className="p-8 text-center">
          <BarChart3 className="mx-auto mb-3 h-7 w-7 text-[#E5092D]" />
          <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">
            Biblioteca vazia — estatísticas zeradas
          </h2>
          <button
            type="button"
            onClick={onNavigateImport}
            className="gothic-btn-primary mt-4 inline-flex items-center gap-2 rounded-lg px-5 py-2 text-xs font-medium"
          >
            <BookOpen className="h-4 w-4" /> Importar arquivos
          </button>
        </GothicFrame>
      ) : (
        <GothicFrame className="space-y-3 p-5">
          <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">
            Distribuição por categoria
          </h2>
          <div className="space-y-2.5">
            {stats.categoryBreakdown.map((item) => {
              const widthPct = item.count > 0 ? Math.max(6, Math.round((item.count / maxCategoryCount) * 100)) : 0;
              return (
                <div key={item.category} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#F5EFF1]">{item.category}</span>
                    <span className="tabular-nums text-[#A89DA2]">
                      {formatObrasCount(item.count)} · {formatBytes(item.bytes)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-[#650D20] to-[#FF173D]" style={{ width: `${widthPct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </GothicFrame>
      )}
    </div>
  );
};
