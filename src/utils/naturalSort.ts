export interface ParsedChapterMeta {
  volumeNumber: number | null;
  chapterNumber: number | null;
  displayTitle: string;
  isAmbiguous: boolean;
}

export interface ChapterGroupInput {
  path: string;
  name: string;
  size: number;
}

export interface GroupedChapterDraft {
  id: string;
  title: string;
  volumeNumber: number | null;
  chapterNumber: number | null;
  files: ChapterGroupInput[];
  isAmbiguous: boolean;
}

export interface GroupedWorkResult {
  workTitle: string;
  chapters: GroupedChapterDraft[];
  hasAmbiguity: boolean;
  ambiguityReason: string;
}

const NUMBER_TOKEN_RE = /(\d+(?:[.,]\d+)?)/g;

/**
 * Natural alphanumeric comparator supporting Portuguese accents and multi-digit numbers.
 * Ensures "Capítulo 2" < "Capítulo 10" and "001.jpg" < "002.jpg" < "10.jpg".
 */
export function naturalCompare(a: string, b: string): number {
  const normA = a.normalize('NFC');
  const normB = b.normalize('NFC');
  const partsA = normA.split(NUMBER_TOKEN_RE).filter((p) => p.length > 0);
  const partsB = normB.split(NUMBER_TOKEN_RE).filter((p) => p.length > 0);

  const len = Math.min(partsA.length, partsB.length);
  for (let i = 0; i < len; i++) {
    const segA = partsA[i];
    const segB = partsB[i];
    const numA = parseFloat(segA.replace(',', '.'));
    const numB = parseFloat(segB.replace(',', '.'));
    const aIsNum = /^\d+(?:[.,]\d+)?$/.test(segA) && !Number.isNaN(numA);
    const bIsNum = /^\d+(?:[.,]\d+)?$/.test(segB) && !Number.isNaN(numB);

    if (aIsNum && bIsNum) {
      if (numA !== numB) {
        return numA - numB;
      }
      // Tie-break by zero-padding length if equal value (e.g. 01 vs 1)
      if (segA.length !== segB.length) {
        return segA.length - segB.length;
      }
    } else {
      const cmp = segA.localeCompare(segB, 'pt-BR', { sensitivity: 'base' });
      if (cmp !== 0) {
        return cmp;
      }
    }
  }
  return partsA.length - partsB.length;
}

/**
 * Extracts volume and chapter numbers from folder or file names like:
 * - "Capítulo 1", "Capítulo 01", "Capítulo 001"
 * - "Chapter 10", "Ch. 04", "Cap 12.5"
 * - "Vol. 2 Cap. 15", "Volume 1 - Capítulo 3"
 * - "001", "002"
 */
export function parseChapterMetadata(rawName: string): ParsedChapterMeta {
  const cleaned = rawName
    .replace(/\.[a-z]{2,5}$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return {
      volumeNumber: null,
      chapterNumber: null,
      displayTitle: 'Capítulo 1',
      isAmbiguous: true,
    };
  }

  const volMatch = cleaned.match(/(?:vol(?:ume)?\.?|v\.?)\s*(\d+(?:[.,]\d+)?)/i);
  const volumeNumber = volMatch ? parseFloat(volMatch[1].replace(',', '.')) : null;

  const chapMatch = cleaned.match(
    /(?:cap(?:[ií]tulo)?\.?|chap(?:ter)?\.?|ch\.?|ep(?:is[oó]dio)?\.?)\s*(\d+(?:[.,]\d+)?)/i
  );

  let chapterNumber: number | null = chapMatch
    ? parseFloat(chapMatch[1].replace(',', '.'))
    : null;

  if (chapterNumber === null) {
    // Strip volume token before searching standalone numbers
    const withoutVol = volMatch ? cleaned.replace(volMatch[0], '').trim() : cleaned;
    const numMatches = [...withoutVol.matchAll(/\b(\d+(?:[.,]\d+)?)\b/g)];
    if (numMatches.length === 1) {
      chapterNumber = parseFloat(numMatches[0][1].replace(',', '.'));
    } else if (numMatches.length > 1) {
      // Multiple ambiguous numbers (e.g. "10 - 2024" or "2 - Part 3")
      chapterNumber = parseFloat(numMatches[0][1].replace(',', '.'));
      return {
        volumeNumber,
        chapterNumber,
        displayTitle: formatChapterLabel(volumeNumber, chapterNumber, cleaned),
        isAmbiguous: true,
      };
    }
  }

  const isAmbiguous = chapterNumber === null && volumeNumber === null;
  return {
    volumeNumber,
    chapterNumber,
    displayTitle: formatChapterLabel(volumeNumber, chapterNumber, cleaned),
    isAmbiguous,
  };
}

function formatChapterLabel(
  volumeNumber: number | null,
  chapterNumber: number | null,
  fallback: string
): string {
  if (volumeNumber !== null && chapterNumber !== null) {
    return `Vol. ${volumeNumber} · Capítulo ${chapterNumber}`;
  }
  if (chapterNumber !== null) {
    return `Capítulo ${chapterNumber}`;
  }
  if (volumeNumber !== null) {
    return `Volume ${volumeNumber}`;
  }
  return fallback;
}

export function compareChapterMeta(
  a: { volumeNumber: number | null; chapterNumber: number | null; title: string },
  b: { volumeNumber: number | null; chapterNumber: number | null; title: string }
): number {
  const volA = a.volumeNumber ?? 0;
  const volB = b.volumeNumber ?? 0;
  if (volA !== volB) {
    return volA - volB;
  }

  if (a.chapterNumber !== null && b.chapterNumber !== null) {
    if (a.chapterNumber !== b.chapterNumber) {
      return a.chapterNumber - b.chapterNumber;
    }
  } else if (a.chapterNumber !== null) {
    return -1;
  } else if (b.chapterNumber !== null) {
    return 1;
  }

  return naturalCompare(a.title, b.title);
}

/**
 * Organizes an array of image entries (from folder or ZIP/CBZ) into ordered chapters and pages.
 * Detects ambiguous folder layouts so the UI can ask the user to review before saving.
 */
export function organizeImageEntriesIntoChapters(
  entries: ChapterGroupInput[],
  defaultTitle: string
): GroupedWorkResult {
  const cleanTitle = defaultTitle.replace(/\.[a-z0-9]{1,5}$/i, '').trim() || 'Obra importada';

  // Ignore OS metadata files like __MACOSX or .DS_Store
  const validEntries = entries.filter((e) => {
    const normalized = e.path.replace(/\\/g, '/');
    return (
      !normalized.includes('__MACOSX/') &&
      !normalized.split('/').some((seg) => seg.startsWith('.') || seg === 'Thumbs.db')
    );
  });

  if (validEntries.length === 0) {
    return {
      workTitle: cleanTitle,
      chapters: [],
      hasAmbiguity: false,
      ambiguityReason: '',
    };
  }

  // Group by parent folder path
  const byFolder = new Map<string, ChapterGroupInput[]>();
  for (const item of validEntries) {
    const parts = item.path.replace(/\\/g, '/').split('/').filter(Boolean);
    const folderKey = parts.length > 1 ? parts.slice(0, -1).join('/') : '__root__';
    const list = byFolder.get(folderKey) || [];
    list.push(item);
    byFolder.set(folderKey, list);
  }

  // Detect if there is a common root wrapper folder (e.g. "Solo Leveling/Capítulo 01/01.jpg")
  const folderKeys = [...byFolder.keys()];
  let resolvedWorkTitle = cleanTitle;
  const normalizedGroups = new Map<string, ChapterGroupInput[]>();

  if (folderKeys.length > 1) {
    const splitKeys = folderKeys.filter((k) => k !== '__root__').map((k) => k.split('/'));
    const firstSegments = new Set(splitKeys.map((s) => s[0]));
    if (firstSegments.size === 1 && splitKeys.every((s) => s.length >= 2)) {
      const rootFolder = [...firstSegments][0];
      resolvedWorkTitle = rootFolder;
      for (const [key, list] of byFolder.entries()) {
        if (key === '__root__') {
          normalizedGroups.set('__root__', list);
        } else {
          const stripped = key.split('/').slice(1).join('/') || rootFolder;
          const prev = normalizedGroups.get(stripped) || [];
          normalizedGroups.set(stripped, prev.concat(list));
        }
      }
    } else {
      for (const [k, v] of byFolder.entries()) normalizedGroups.set(k, v);
    }
  } else {
    for (const [k, v] of byFolder.entries()) normalizedGroups.set(k, v);
  }

  const drafts: GroupedChapterDraft[] = [];
  let ambiguityCount = 0;

  for (const [folderKey, files] of normalizedGroups.entries()) {
    const sortedFiles = [...files].sort((a, b) => naturalCompare(a.name, b.name));
    if (folderKey === '__root__' && normalizedGroups.size === 1) {
      drafts.push({
        id: 'chap-1',
        title: 'Capítulo 1',
        volumeNumber: null,
        chapterNumber: 1,
        files: sortedFiles,
        isAmbiguous: false,
      });
    } else {
      const leafFolder = folderKey === '__root__' ? 'Arquivos soltos' : folderKey.split('/').pop() || folderKey;
      const meta = parseChapterMetadata(leafFolder);
      if (meta.isAmbiguous || folderKey === '__root__') {
        ambiguityCount++;
      }
      drafts.push({
        id: `chap-${drafts.length + 1}`,
        title: meta.displayTitle,
        volumeNumber: meta.volumeNumber,
        chapterNumber: meta.chapterNumber,
        files: sortedFiles,
        isAmbiguous: meta.isAmbiguous || folderKey === '__root__',
      });
    }
  }

  drafts.sort(compareChapterMeta);

  const hasDuplicateNums = (() => {
    const seen = new Set<string>();
    for (const d of drafts) {
      if (d.chapterNumber !== null) {
        const key = `${d.volumeNumber ?? 0}:${d.chapterNumber}`;
        if (seen.has(key)) return true;
        seen.add(key);
      }
    }
    return false;
  })();

  const hasAmbiguity = drafts.length > 1 && (ambiguityCount > 0 || hasDuplicateNums);
  const ambiguityReason = hasDuplicateNums
    ? 'Foram detectados capítulos com numeração repetida. Revise a ordem antes de finalizar.'
    : ambiguityCount > 0
      ? 'Algumas pastas ou arquivos não possuem numeração clara de capítulo. Confira a ordem sugerida.'
      : '';

  return {
    workTitle: resolvedWorkTitle,
    chapters: drafts,
    hasAmbiguity,
    ambiguityReason,
  };
}
