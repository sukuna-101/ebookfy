import type {
  TouchZoneAction,
  TouchZoneGrid,
  TouchZonePreset,
  VisualFilterConfig,
} from '../types/ebookfy';

export interface VirtualPageSlot {
  fileId: string;
  originalPageIndex: number;
  half: 'full' | 'left' | 'right';
}

export interface PageDimensionsInfo {
  fileId: string;
  width: number;
  height: number;
}

/**
 * R2: Computes virtual page slots for single or dual-page manga/comic mode,
 * optionally splitting wide landscape spreads (width/height > 1.2) into two logical halves
 * in the configured reading direction (RTL reads right half first, LTR reads left half first),
 * and keeping page 0 standalone as cover when standaloneCover is true.
 */
export function buildVirtualPageSlots(
  pageFileIds: string[],
  dimensionsMap: Record<string, { width: number; height: number }>,
  options: {
    layout: 'single' | 'double';
    direction: 'ltr' | 'rtl';
    autoSplitWidePages: boolean;
    standaloneCoverPage: boolean;
  }
): VirtualPageSlot[] {
  const expanded: VirtualPageSlot[] = [];

  for (let i = 0; i < pageFileIds.length; i++) {
    const fileId = pageFileIds[i];
    const dims = dimensionsMap[fileId];
    const aspect = dims && dims.height > 0 ? dims.width / dims.height : 0.7;
    const isWide = options.autoSplitWidePages && aspect > 1.2 && !(options.standaloneCoverPage && i === 0);

    if (isWide) {
      if (options.direction === 'rtl') {
        expanded.push({ fileId, originalPageIndex: i, half: 'right' });
        expanded.push({ fileId, originalPageIndex: i, half: 'left' });
      } else {
        expanded.push({ fileId, originalPageIndex: i, half: 'left' });
        expanded.push({ fileId, originalPageIndex: i, half: 'right' });
      }
    } else {
      expanded.push({ fileId, originalPageIndex: i, half: 'full' });
    }
  }

  return expanded;
}

/**
 * Builds visual spread pairs from virtual slots respecting standaloneCoverPage
 * and never pairing half-split pages with adjacent full pages awkwardly.
 */
export function buildSpreadRanges(
  slots: VirtualPageSlot[],
  layout: 'single' | 'double',
  standaloneCoverPage: boolean
): number[][] {
  if (slots.length === 0) return [];
  if (layout === 'single') {
    return slots.map((_, idx) => [idx]);
  }

  const spreads: number[][] = [];
  let cursor = 0;

  if (standaloneCoverPage && slots[0].originalPageIndex === 0 && slots[0].half === 'full') {
    spreads.push([0]);
    cursor = 1;
  }

  while (cursor < slots.length) {
    const first = slots[cursor];
    const second = slots[cursor + 1];
    if (
      second &&
      first.half === 'full' &&
      second.half === 'full'
    ) {
      spreads.push([cursor, cursor + 1]);
      cursor += 2;
    } else {
      spreads.push([cursor]);
      cursor += 1;
    }
  }

  return spreads;
}

/**
 * R5: Builds CSS filter string and overlay tint/dim styles independent of OS brightness.
 */
export function buildVisualFilterEffects(config: VisualFilterConfig): {
  cssFilter: string;
  warmthRgba: string | null;
  dimOpacity: number;
} {
  const { preset, custom } = config;
  const b = Math.max(30, Math.min(160, custom.brightness));
  const c = Math.max(50, Math.min(170, custom.contrast));
  const s = Math.max(0, Math.min(180, custom.saturate));
  const h = custom.hueRotate;

  let cssFilter = 'none';
  let warmthAlpha = custom.warmthOverlay / 100;
  let warmthColor = '255, 196, 120';

  if (preset === 'sepia') {
    cssFilter = 'sepia(0.55) contrast(0.96) brightness(0.96)';
    warmthAlpha = Math.max(warmthAlpha, 0.14);
  } else if (preset === 'paper') {
    cssFilter = 'sepia(0.22) contrast(0.92) saturate(0.88) brightness(0.98)';
    warmthAlpha = Math.max(warmthAlpha, 0.1);
  } else if (preset === 'night-green') {
    cssFilter = 'sepia(0.4) hue-rotate(70deg) saturate(0.75) brightness(0.84) contrast(0.96)';
    warmthColor = '70, 140, 85';
    warmthAlpha = Math.max(warmthAlpha, 0.12);
  } else if (preset === 'grayscale') {
    cssFilter = 'grayscale(1) contrast(1.06)';
  } else if (preset === 'invert') {
    cssFilter = 'invert(0.92) hue-rotate(180deg)';
  } else if (preset === 'custom') {
    cssFilter = `brightness(${b}%) contrast(${c}%) saturate(${s}%) hue-rotate(${h}deg)`;
  }

  return {
    cssFilter,
    warmthRgba: warmthAlpha > 0.01 ? `rgba(${warmthColor}, ${warmthAlpha.toFixed(2)})` : null,
    dimOpacity: Math.max(0, Math.min(0.85, custom.dimOverlay / 100)),
  };
}

/**
 * R7: Touch zone preset factory and 3x3 coordinate hit mapper.
 */
export function getTouchZonePresetCells(preset: TouchZonePreset): TouchZoneGrid['cells'] {
  if (preset === 'manhwa-vertical') {
    return [
      'scroll_up',
      'scroll_up',
      'scroll_up',
      'prev',
      'menu',
      'next',
      'scroll_down',
      'scroll_down',
      'scroll_down',
    ];
  }
  if (preset === 'manga-rtl') {
    return ['next', 'menu', 'prev', 'next', 'menu', 'prev', 'next', 'bookmark', 'prev'];
  }
  // kindle & default custom
  return ['prev', 'menu', 'next', 'prev', 'menu', 'next', 'prev', 'bookmark', 'next'];
}

export function resolveTouchZoneAction(
  relX: number,
  relY: number,
  grid: TouchZoneGrid
): TouchZoneAction {
  const col = relX < 0.33 ? 0 : relX > 0.67 ? 2 : 1;
  const row = relY < 0.33 ? 0 : relY > 0.67 ? 2 : 1;
  const idx = row * 3 + col;
  return grid.cells[idx] || 'menu';
}

/**
 * R14: Estimates remaining reading minutes at ~220 words per minute.
 */
export function computeRemainingMinutes(
  chapters: Array<{ textContent?: string }>,
  currentChapterIndex: number,
  currentScrollRatio: number,
  wpm = 220
): number {
  let remainingWords = 0;
  for (let i = currentChapterIndex; i < chapters.length; i++) {
    const text = chapters[i]?.textContent || '';
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    if (i === currentChapterIndex) {
      remainingWords += Math.round(words * Math.max(0, 1 - currentScrollRatio));
    } else {
      remainingWords += words;
    }
  }
  return Math.max(1, Math.ceil(remainingWords / Math.max(80, wpm)));
}

/**
 * R16: Splits chapter text into clean speakable sentences for synchronized TTS playback.
 */
export function splitTextIntoSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const raw = cleaned.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [cleaned];
  return raw.map((s) => s.trim()).filter((s) => s.length > 0);
}
