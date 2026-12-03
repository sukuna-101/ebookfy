import type { Work } from '../types/ebookfy';
import { naturalCompare } from './naturalSort';

function normalizeSearchText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Fast subsequence/fuzzy scorer (<50ms across 10k items).
 */
export function fuzzyMatchScore(queryNorm: string, targetNorm: string): number {
  if (!queryNorm) return 1;
  if (!targetNorm) return 0;

  if (targetNorm === queryNorm) return 100;
  if (targetNorm.startsWith(queryNorm)) return 85;
  const idx = targetNorm.indexOf(queryNorm);
  if (idx >= 0) return 70 - Math.min(20, idx * 0.4);

  // Ordered token / subsequence match for typos & initials
  const tokens = queryNorm.split(/\s+/).filter(Boolean);
  if (tokens.length > 1 && tokens.every((t) => targetNorm.includes(t))) {
    return 60;
  }

  let qi = 0;
  let gaps = 0;
  for (let ti = 0; ti < targetNorm.length && qi < queryNorm.length; ti++) {
    if (targetNorm[ti] === queryNorm[qi]) {
      qi++;
    } else if (qi > 0) {
      gaps++;
    }
  }
  if (qi === queryNorm.length && gaps <= queryNorm.length * 3) {
    return Math.max(15, 45 - gaps);
  }
  return 0;
}

export function fuzzySearchWorks(works: Work[], query: string): Work[] {
  const qNorm = normalizeSearchText(query);
  if (!qNorm) return works;

  const scored: Array<{ work: Work; score: number }> = [];
  for (const w of works) {
    const titleScore = fuzzyMatchScore(qNorm, normalizeSearchText(w.title));
    const seriesScore = w.series
      ? fuzzyMatchScore(qNorm, normalizeSearchText(w.series)) * 0.9
      : 0;
    const authorScore = fuzzyMatchScore(qNorm, normalizeSearchText(w.author)) * 0.85;
    const tagScore = Math.max(
      0,
      ...(w.tags || []).map((t) => fuzzyMatchScore(qNorm, normalizeSearchText(t)) * 0.75),
      w.genre ? fuzzyMatchScore(qNorm, normalizeSearchText(w.genre)) * 0.75 : 0
    );
    const metaScore = fuzzyMatchScore(
      qNorm,
      normalizeSearchText(`${w.category} ${w.format}`)
    ) * 0.6;

    const best = Math.max(titleScore, seriesScore, authorScore, tagScore, metaScore);
    if (best > 0) {
      scored.push({ work: w, score: best });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.work);
}

export interface SeriesGroup {
  seriesName: string;
  works: Work[];
  totalWorks: number;
  completedWorks: number;
  coverFileId: string | null;
  nextChapterLabel: string;
  primaryWork: Work;
}

/**
 * M2: Aggregates works belonging to the same series (or individual standalone works).
 */
export function groupWorksBySeries(works: Work[]): SeriesGroup[] {
  const map = new Map<string, Work[]>();

  for (const w of works) {
    const key = w.series?.trim() || w.title.trim();
    const list = map.get(key) || [];
    list.push(w);
    map.set(key, list);
  }

  const groups: SeriesGroup[] = [];
  for (const [seriesName, items] of map.entries()) {
    const sorted = [...items].sort((a, b) => {
      const nA = a.seriesNumber ?? Number.MAX_SAFE_INTEGER;
      const nB = b.seriesNumber ?? Number.MAX_SAFE_INTEGER;
      if (nA !== nB) return nA - nB;
      return naturalCompare(a.title, b.title);
    });

    const nextCandidate =
      sorted.find((w) => w.status === 'in_progress') ||
      sorted.find((w) => w.status === 'not_started') ||
      sorted[sorted.length - 1];

    const completedWorks = sorted.filter((w) => w.status === 'completed').length;
    const nextNum = nextCandidate.seriesNumber;
    const nextChapterLabel =
      nextCandidate.status === 'completed'
        ? 'Série concluída'
        : nextNum !== undefined
          ? `Próx. vol/cap. ${nextNum}`
          : nextCandidate.progress > 0
            ? `Continuar (${nextCandidate.progress}%)`
            : 'Próx. cap. 1';

    groups.push({
      seriesName,
      works: sorted,
      totalWorks: sorted.length,
      completedWorks,
      coverFileId: sorted.find((w) => w.coverFileId)?.coverFileId || null,
      nextChapterLabel,
      primaryWork: nextCandidate,
    });
  }

  return groups.sort(
    (a, b) =>
      (b.primaryWork.lastReadAt || b.primaryWork.importedAt) -
      (a.primaryWork.lastReadAt || a.primaryWork.importedAt)
  );
}

/**
 * M5: Recommends next works locally by same series, shared tags, author, or unfinished status.
 */
export function recommendNextWorks(works: Work[], maxItems = 4): Work[] {
  if (works.length === 0) return [];
  const active = works.filter((w) => w.status === 'in_progress');
  const seed = active[0] || works[0];
  const seedTags = new Set((seed.tags || []).map((t) => t.toLowerCase()));

  return works
    .filter((w) => w.status !== 'completed')
    .map((w) => {
      let score = 0;
      if (w.inReadingQueue) score += 40;
      if (seed.series && w.series && w.series === seed.series && w.id !== seed.id) score += 35;
      if (w.author && w.author === seed.author && w.author !== 'Autor local') score += 20;
      if (w.category === seed.category) score += 10;
      for (const t of w.tags || []) {
        if (seedTags.has(t.toLowerCase())) score += 12;
      }
      if (w.status === 'not_started') score += 5;
      return { work: w, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, maxItems)
    .map((x) => x.work);
}
