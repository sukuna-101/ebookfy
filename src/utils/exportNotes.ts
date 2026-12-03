import type {
  Bookmark,
  ReadingGoalsConfig,
  ReadingSession,
  Work,
} from '../types/ebookfy';

/**
 * S3: Exports bookmarks/highlights/notes to clean Markdown.
 */
export function exportBookmarksToMarkdown(bookmarks: Bookmark[], works: Work[]): string {
  const workMap = new Map(works.map((w) => [w.id, w]));
  const lines: string[] = [
    '# Ebookfy — Anotações e Destaques',
    `Exportado em ${new Date().toLocaleDateString('pt-BR')}`,
    '',
  ];

  const byWork = new Map<string, Bookmark[]>();
  for (const bm of bookmarks) {
    const arr = byWork.get(bm.workId) || [];
    arr.push(bm);
    byWork.set(bm.workId, arr);
  }

  for (const [workId, items] of byWork.entries()) {
    const work = workMap.get(workId);
    lines.push(`## ${work?.title || 'Obra removida'}`);
    if (work?.author) lines.push(`*Autor:* ${work.author}`);
    lines.push('');

    for (const bm of items) {
      const colorTag = bm.color ? ` [${bm.color}]` : '';
      lines.push(`### ${bm.label}${colorTag}`);
      if (bm.excerpt) {
        lines.push(`> "${bm.excerpt}"`);
      }
      if (bm.note) {
        lines.push(bm.note);
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}

/**
 * S3: Exports bookmarks/highlights/notes to RFC 4180 safe CSV.
 */
export function exportBookmarksToCsv(bookmarks: Bookmark[], works: Work[]): string {
  const workMap = new Map(works.map((w) => [w.id, w]));
  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;

  const rows = [['Obra', 'Marcador', 'Página', 'Cor', 'Trecho', 'Nota', 'Data'].join(',')];

  for (const bm of bookmarks) {
    const work = workMap.get(bm.workId);
    rows.push(
      [
        escapeCsv(work?.title || 'Obra removida'),
        escapeCsv(bm.label),
        String(bm.page + 1),
        escapeCsv(bm.color || 'crimson'),
        escapeCsv(bm.excerpt || ''),
        escapeCsv(bm.note || ''),
        escapeCsv(new Date(bm.createdAt).toISOString()),
      ].join(',')
    );
  }

  return rows.join('\n');
}

export interface ReadingStreaksSummary {
  currentStreakDays: number;
  longestStreakDays: number;
  todayMinutes: number;
  weekPages: number;
  monthChapters: number;
  activeDateKeys: Set<string>;
  unlockedAchievements: Array<{ id: string; title: string; description: string }>;
  yearInReview: {
    year: number;
    totalMinutes: number;
    completedWorks: number;
    totalBookmarks: number;
    topCategory: string;
  };
}

export function getLocalDateKey(ts = Date.now()): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeStreaksAndAchievements(
  sessions: ReadingSession[],
  works: Work[],
  bookmarks: Bookmark[],
  goals: ReadingGoalsConfig,
  nowTs = Date.now()
): ReadingStreaksSummary {
  const activeDateKeys = new Set<string>();
  const minutesByDay = new Map<string, number>();

  const todayKey = getLocalDateKey(nowTs);
  const weekAgo = nowTs - 7 * 24 * 60 * 60 * 1000;
  const currentMonthPrefix = todayKey.slice(0, 7);
  const currentYear = new Date(nowTs).getFullYear();

  let todayMinutes = 0;
  let weekPages = 0;
  let monthChapters = 0;
  let totalMinutesYear = 0;

  for (const s of sessions) {
    activeDateKeys.add(s.dateKey);
    const mins = s.durationSec / 60;
    minutesByDay.set(s.dateKey, (minutesByDay.get(s.dateKey) || 0) + mins);
    if (s.dateKey === todayKey) todayMinutes += mins;
    if (s.timestamp >= weekAgo) weekPages += s.pagesRead;
    if (s.dateKey.startsWith(currentMonthPrefix)) monthChapters += s.chaptersCompleted;
    if (s.dateKey.startsWith(String(currentYear))) totalMinutesYear += mins;
  }

  // Fallback chapters completed count from works if no explicit session increment logged yet
  const totalCompletedChapters = works.reduce(
    (sum, w) => sum + (w.completedChapterIds?.length || 0),
    0
  );
  monthChapters = Math.max(monthChapters, totalCompletedChapters);

  // Calculate current streak ending today or yesterday
  let currentStreakDays = 0;
  for (let offset = 0; offset < 365; offset++) {
    const key = getLocalDateKey(nowTs - offset * 86400000);
    if (activeDateKeys.has(key)) {
      currentStreakDays++;
    } else if (offset === 0) {
      // Allow streak still alive from yesterday before today's session starts
      continue;
    } else {
      break;
    }
  }

  // Calculate longest streak across sorted unique days
  const sortedDays = Array.from(activeDateKeys).sort();
  let longestStreakDays = 0;
  let run = 0;
  let prevMs: number | null = null;
  for (const key of sortedDays) {
    const ms = new Date(`${key}T12:00:00`).getTime();
    if (prevMs !== null && Math.round((ms - prevMs) / 86400000) === 1) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreakDays) longestStreakDays = run;
    prevMs = ms;
  }

  const completedWorks = works.filter((w) => w.status === 'completed').length;
  const distinctFormats = new Set(works.map((w) => w.format)).size;

  const unlockedAchievements: Array<{ id: string; title: string; description: string }> = [];
  if (works.length >= 1) {
    unlockedAchievements.push({
      id: 'first-work',
      title: 'Primeira Relíquia',
      description: 'Importou sua primeira obra privada no Ebookfy.',
    });
  }
  if (completedWorks >= 1) {
    unlockedAchievements.push({
      id: 'first-finish',
      title: 'Fim do Capítulo',
      description: 'Concluiu 100% da primeira obra.',
    });
  }
  if (bookmarks.length >= 5) {
    unlockedAchievements.push({
      id: 'curator',
      title: 'Arquivista Sombrio',
      description: 'Salvou 5 ou mais destaques e anotações.',
    });
  }
  if (distinctFormats >= 3) {
    unlockedAchievements.push({
      id: 'polyglot-formats',
      title: 'Leitor Universal',
      description: 'Leu ou importou 3 formatos diferentes.',
    });
  }
  if (currentStreakDays >= 3) {
    unlockedAchievements.push({
      id: 'streak-3',
      title: 'Chama Constante',
      description: 'Manteve uma sequência de 3+ dias de leitura.',
    });
  }
  if (todayMinutes >= goals.dailyMinutesTarget && goals.dailyMinutesTarget > 0) {
    unlockedAchievements.push({
      id: 'daily-goal',
      title: 'Meta Diária Cumprida',
      description: `Atingiu ${goals.dailyMinutesTarget} min de leitura hoje.`,
    });
  }

  const catFreq = new Map<string, number>();
  for (const w of works) {
    catFreq.set(w.category, (catFreq.get(w.category) || 0) + 1);
  }
  const topCategory =
    Array.from(catFreq.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Nenhuma';

  return {
    currentStreakDays,
    longestStreakDays,
    todayMinutes: Math.round(todayMinutes),
    weekPages,
    monthChapters,
    activeDateKeys,
    unlockedAchievements,
    yearInReview: {
      year: currentYear,
      totalMinutes: Math.round(totalMinutesYear),
      completedWorks,
      totalBookmarks: bookmarks.length,
      topCategory,
    },
  };
}
