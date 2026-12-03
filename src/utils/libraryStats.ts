import {
  WORK_CATEGORIES,
  type Bookmark,
  type HistoryEntry,
  type Work,
  type WorkCategory,
} from '../types/ebookfy';

export interface LibraryStatistics {
  totalWorks: number;
  completedWorks: number;
  inProgressWorks: number;
  notStartedWorks: number;
  favoriteWorks: number;
  totalChapters: number;
  completedChapters: number;
  totalPages: number;
  totalBytes: number;
  averageProgress: number;
  totalNotesAndBookmarks: number;
  totalHistoryEvents: number;
  categoryBreakdown: Array<{ category: WorkCategory; count: number; bytes: number }>;
  formatBreakdown: Array<{ format: string; count: number }>;
}

export function computeLibraryStatistics(
  works: Work[],
  bookmarks: Bookmark[],
  history: HistoryEntry[]
): LibraryStatistics {
  const totalWorks = works.length;
  let completedWorks = 0;
  let inProgressWorks = 0;
  let notStartedWorks = 0;
  let favoriteWorks = 0;
  let totalChapters = 0;
  let completedChapters = 0;
  let totalPages = 0;
  let totalBytes = 0;
  let progressSum = 0;

  const formatMap = new Map<string, number>();

  for (const w of works) {
    if (w.status === 'completed') completedWorks += 1;
    else if (w.status === 'in_progress') inProgressWorks += 1;
    else notStartedWorks += 1;

    if (w.isFavorite) favoriteWorks += 1;
    totalChapters += w.totalChapters || 0;
    completedChapters += w.completedChapterIds?.length || 0;
    totalPages += w.totalPages || 0;
    totalBytes += w.totalBytes || 0;
    progressSum += w.progress || 0;

    const fmt = (w.format || 'outro').toUpperCase();
    formatMap.set(fmt, (formatMap.get(fmt) || 0) + 1);
  }

  const categoryBreakdown = WORK_CATEGORIES.map((category) => {
    const items = works.filter((w) => w.category === category);
    return {
      category,
      count: items.length,
      bytes: items.reduce((sum, item) => sum + (item.totalBytes || 0), 0),
    };
  });

  const formatBreakdown = Array.from(formatMap.entries())
    .map(([format, count]) => ({ format, count }))
    .sort((a, b) => b.count - a.count || a.format.localeCompare(b.format));

  return {
    totalWorks,
    completedWorks,
    inProgressWorks,
    notStartedWorks,
    favoriteWorks,
    totalChapters,
    completedChapters,
    totalPages,
    totalBytes,
    averageProgress: totalWorks > 0 ? Math.round(progressSum / totalWorks) : 0,
    totalNotesAndBookmarks: bookmarks.length,
    totalHistoryEvents: history.length,
    categoryBreakdown,
    formatBreakdown,
  };
}

export function parseTagsInput(raw: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const piece of raw.split(',')) {
    const clean = piece.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      tags.push(clean);
    }
  }
  return tags;
}

export function toggleChapterCompletionList(
  existing: string[] | undefined,
  chapterId: string
): string[] {
  const current = existing || [];
  if (current.includes(chapterId)) {
    return current.filter((id) => id !== chapterId);
  }
  return [...current, chapterId];
}

export function findDuplicateWorkIds(works: Work[]): Set<string> {
  const byHash = new Map<string, string[]>();
  const byNormTitle = new Map<string, string[]>();
  const duplicates = new Set<string>();

  for (const w of works) {
    if (w.fileHash) {
      const list = byHash.get(w.fileHash) || [];
      list.push(w.id);
      byHash.set(w.fileHash, list);
    }
    const norm = w.title.trim().toLowerCase();
    if (norm) {
      const list = byNormTitle.get(norm) || [];
      list.push(w.id);
      byNormTitle.set(norm, list);
    }
  }

  for (const ids of byHash.values()) {
    if (ids.length > 1) ids.forEach((id) => duplicates.add(id));
  }
  for (const ids of byNormTitle.values()) {
    if (ids.length > 1) ids.forEach((id) => duplicates.add(id));
  }

  return duplicates;
}
