import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark as BookmarkIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Columns2,
  HelpCircle,
  Images,
  List,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import { dbRepo } from '../../db/ebookfyDb';
import { ptBR } from '../../i18n/ptBR';
import { bitmapCacheService } from '../../services/bitmapCacheService';
import type {
  AppSettings,
  Bookmark,
  Chapter,
  TouchZoneGrid,
  VisualFilterConfig,
  Work,
  WorkReaderOverride,
} from '../../types/ebookfy';
import {
  buildSpreadRanges,
  buildVirtualPageSlots,
  buildVisualFilterEffects,
  resolveTouchZoneAction,
} from '../../utils/readerMath';
import { ReaderAiModal } from './ReaderAiModal';
import { ReaderFilterDrawer } from './ReaderFilterDrawer';
import { ReaderOnboardingModal, ReaderShortcutsModal } from './ReaderOnboardingModal';
import { ReaderRadialMenu } from './ReaderRadialMenu';
import { ReaderThumbnailStrip } from './ReaderThumbnailStrip';
import { VisualPageViewport } from './VisualPageViewport';

interface UnifiedVisualReaderProps {
  work: Work;
  chapters: Chapter[];
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onSaveWorkOverride: (override: WorkReaderOverride | undefined) => Promise<void> | void;
  onSaveProgress: (chapterId: string, page: number, scrollOffset: number, progressPct: number) => void;
  onToggleChapterCompleted?: (chapterId: string) => void;
  onBookmarksChanged?: () => void;
  onClose: () => void;
}

const BG_MAP: Record<string, string> = {
  black: 'bg-[#080607] text-[#F5EFF1]',
  oled: 'bg-black text-[#F5EFF1]',
  gray: 'bg-[#1D1B1C] text-[#F5EFF1]',
  sepia: 'bg-[#EFE3CE] text-[#2C2118]',
  paper: 'bg-[#F5F2EA] text-[#1C1917]',
  white: 'bg-[#FAF8F5] text-[#1C1917]',
};

export const UnifiedVisualReader: React.FC<UnifiedVisualReaderProps> = ({
  work,
  chapters,
  settings,
  onUpdateSettings,
  onSaveWorkOverride,
  onSaveProgress,
  onToggleChapterCompleted,
  onBookmarksChanged,
  onClose,
}) => {
  const defaultIsWebtoon =
    work.category === 'Manhwas' || work.category === 'Webtoons' || work.category === 'Manhuas';

  const [visualMode, setVisualMode] = useState<'vertical' | 'paged'>(
    work.readerConfig?.visualMode || (defaultIsWebtoon ? 'vertical' : 'paged')
  );
  const [direction, setDirection] = useState<'ltr' | 'rtl'>(
    work.readerConfig?.direction || (defaultIsWebtoon ? 'ltr' : settings.mangaPrefs.direction)
  );
  const [layout, setLayout] = useState<'single' | 'double'>(
    work.readerConfig?.layout || settings.mangaPrefs.layout
  );
  const [fit, setFit] = useState<'width' | 'height' | 'original'>(
    work.readerConfig?.fit || (defaultIsWebtoon ? 'width' : settings.mangaPrefs.fit)
  );
  const [autoSplit, setAutoSplit] = useState<boolean>(
    work.readerConfig?.autoSplitWidePages ?? settings.mangaPrefs.autoSplitWidePages ?? true
  );
  const [standaloneCover, setStandaloneCover] = useState<boolean>(
    work.readerConfig?.standaloneCoverPage ?? settings.mangaPrefs.standaloneCoverPage ?? true
  );
  const [splitCutPoint] = useState<number>(
    work.readerConfig?.splitCutPoint ?? settings.mangaPrefs.splitCutPoint ?? 50
  );
  const [splitOverlapPct] = useState<number>(
    work.readerConfig?.splitOverlapPx ?? settings.mangaPrefs.splitOverlapPx ?? 0
  );
  const [panelWidth, setPanelWidth] = useState<number>(
    work.readerConfig?.panelWidth ?? settings.manhwaPrefs.panelWidth
  );
  const [panelGap, setPanelGap] = useState<number>(
    work.readerConfig?.panelGap ?? settings.manhwaPrefs.panelGap
  );
  const [zoom, setZoom] = useState<number>(
    work.readerConfig?.zoom ?? (defaultIsWebtoon ? settings.manhwaPrefs.zoom : settings.mangaPrefs.zoom)
  );
  const [background, setBackground] = useState<string>(
    work.readerConfig?.background ?? settings.manhwaPrefs.background
  );

  const [filters, setFilters] = useState<VisualFilterConfig>(
    work.readerConfig?.visualFilters || settings.visualFilters
  );
  const [touchZones, setTouchZones] = useState<TouchZoneGrid>(
    work.readerConfig?.touchZones || settings.touchZones
  );

  const [chapterIndex, setChapterIndex] = useState(() => {
    const idx = chapters.findIndex((c) => c.id === work.currentChapterId);
    return idx >= 0 ? idx : 0;
  });
  const [slotCursor, setSlotCursor] = useState(Math.max(0, work.currentPage || 0));
  const [dimsMap, setDimsMap] = useState<Record<string, { width: number; height: number }>>({});
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);

  const [barsVisible, setBarsVisible] = useState(true);
  const [radialOpen, setRadialOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [thumbsOpen, setThumbsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [autoActive, setAutoActive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [readerToast, setReaderToast] = useState<string | null>(null);
  const [onboardingOpen, setOnboardingOpen] = useState(!settings.hasSeenReaderOnboarding);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const currentChapter = chapters[chapterIndex] || chapters[0];
  const pageIds = currentChapter?.pageFileIds || [];

  const notifyToast = useCallback((msg: string) => {
    setReaderToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setReaderToast(null), 2400);
  }, []);

  useEffect(() => {
    dbRepo.getBookmarksForWork(work.id).then(setBookmarks);
  }, [work.id]);

  // Preload +/- 5 pages and refresh known dimensions for R2 wide-page splitting
  useEffect(() => {
    if (pageIds.length === 0) return;
    const rawIdx = Math.min(pageIds.length - 1, Math.max(0, slotCursor));
    bitmapCacheService.preloadRange(pageIds, rawIdx, 5);
    setDimsMap((prev) => ({ ...prev, ...bitmapCacheService.getDimensionsMap(pageIds) }));
  }, [pageIds, slotCursor]);

  const handlePageLoaded = useCallback((fileId: string, dims: { width: number; height: number }) => {
    setDimsMap((prev) => {
      const existing = prev[fileId];
      if (existing && existing.width === dims.width && existing.height === dims.height) return prev;
      return { ...prev, [fileId]: dims };
    });
  }, []);

  const slots = useMemo(
    () =>
      buildVirtualPageSlots(pageIds, dimsMap, {
        layout,
        direction,
        autoSplitWidePages: visualMode === 'paged' && autoSplit,
        standaloneCoverPage: visualMode === 'paged' && standaloneCover,
      }),
    [autoSplit, dimsMap, direction, layout, pageIds, standaloneCover, visualMode]
  );

  const spreads = useMemo(
    () => buildSpreadRanges(slots, visualMode === 'paged' ? layout : 'single', standaloneCover),
    [layout, slots, standaloneCover, visualMode]
  );

  const activeSpreadIdx = useMemo(() => {
    if (spreads.length === 0) return 0;
    const found = spreads.findIndex((pair) => pair.includes(slotCursor));
    return found >= 0 ? found : Math.min(spreads.length - 1, Math.max(0, slotCursor));
  }, [slotCursor, spreads]);

  const activeSlot = slots[Math.min(slots.length - 1, Math.max(0, slotCursor))];
  const activeOriginalPage = activeSlot?.originalPageIndex ?? 0;
  const bufferStatus = bitmapCacheService.getBufferStatus(pageIds, activeOriginalPage, 5);

  const persistWorkConfig = useCallback(
    (patch: Partial<WorkReaderOverride>) => {
      onSaveWorkOverride({
        ...(work.readerConfig || {}),
        visualMode,
        direction,
        layout,
        autoSplitWidePages: autoSplit,
        standaloneCoverPage: standaloneCover,
        fit,
        panelWidth,
        panelGap,
        zoom,
        background: background as WorkReaderOverride['background'],
        visualFilters: filters.applyPerWorkOnly ? filters : work.readerConfig?.visualFilters,
        touchZones: filters.applyPerWorkOnly ? touchZones : work.readerConfig?.touchZones,
        ...patch,
      });
    },
    [
      autoSplit,
      background,
      direction,
      filters,
      fit,
      layout,
      onSaveWorkOverride,
      panelGap,
      panelWidth,
      standaloneCover,
      touchZones,
      visualMode,
      work.readerConfig,
      zoom,
    ]
  );

  const commitProgress = useCallback(
    (chapIdx: number, origPage: number, scrollTop = 0) => {
      const chap = chapters[chapIdx];
      if (!chap) return;
      const pageCount = Math.max(1, chap.pageFileIds.length);
      const frac = Math.min(1, (origPage + 1) / pageCount);
      const pct = Math.min(
        100,
        Math.max(1, Math.round(((chapIdx + frac) / Math.max(1, chapters.length)) * 100))
      );
      onSaveProgress(chap.id, origPage, scrollTop, pct);
    },
    [chapters, onSaveProgress]
  );

  const stepPage = useCallback(
    (delta: -1 | 1) => {
      if (visualMode === 'vertical' && scrollContainerRef.current) {
        const el = scrollContainerRef.current;
        el.scrollBy({ top: delta * Math.round(el.clientHeight * 0.8), behavior: 'smooth' });
        return;
      }
      const nextSpread = activeSpreadIdx + delta;
      if (nextSpread >= 0 && nextSpread < spreads.length) {
        const nextSlotIdx = spreads[nextSpread][0];
        setSlotCursor(nextSlotIdx);
        const origIdx = slots[nextSlotIdx]?.originalPageIndex ?? 0;
        commitProgress(chapterIndex, origIdx);
      } else if (delta > 0 && chapterIndex < chapters.length - 1) {
        setChapterIndex(chapterIndex + 1);
        setSlotCursor(0);
        commitProgress(chapterIndex + 1, 0);
      } else if (delta < 0 && chapterIndex > 0) {
        setChapterIndex(chapterIndex - 1);
        setSlotCursor(0);
        commitProgress(chapterIndex - 1, 0);
      }
    },
    [activeSpreadIdx, chapterIndex, chapters.length, commitProgress, slots, spreads, visualMode]
  );

  const togglePageBookmark = useCallback(
    async (origIdx: number) => {
      if (!currentChapter) return;
      const existing = bookmarks.find(
        (b) => b.chapterId === currentChapter.id && b.page === origIdx
      );
      if (existing) {
        await dbRepo.deleteBookmark(existing.id);
        setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
        notifyToast(`Marcador da pág. ${origIdx + 1} removido.`);
      } else {
        const bm: Bookmark = {
          id: crypto.randomUUID(),
          workId: work.id,
          chapterId: currentChapter.id,
          page: origIdx,
          scrollOffset: scrollContainerRef.current?.scrollTop || 0,
          label: `${currentChapter.title} · Pág. ${origIdx + 1}`,
          color: 'crimson',
          createdAt: Date.now(),
        };
        await dbRepo.saveBookmark(bm);
        setBookmarks((prev) => [bm, ...prev]);
        notifyToast(`Página ${origIdx + 1} marcada nos favoritos.`);
      }
      onBookmarksChanged?.();
    },
    [bookmarks, currentChapter, notifyToast, onBookmarksChanged, work.id]
  );

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement && rootRef.current) {
      rootRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => undefined);
    } else if (document.fullscreenElement) {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => undefined);
    }
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        if (radialOpen || filtersOpen || chaptersOpen || thumbsOpen || shortcutsOpen || aiOpen) {
          setRadialOpen(false);
          setFiltersOpen(false);
          setChaptersOpen(false);
          setThumbsOpen(false);
          setShortcutsOpen(false);
          setAiOpen(false);
        } else {
          onClose();
        }
      } else if (e.key === '?') {
        setShortcutsOpen((v) => !v);
      } else if (e.key.toLowerCase() === 'm') {
        setRadialOpen((v) => !v);
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      } else if (e.key.toLowerCase() === 'b') {
        void togglePageBookmark(activeOriginalPage);
      } else if (e.key === 'Home') {
        setSlotCursor(0);
        scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (e.key === 'End') {
        setSlotCursor(Math.max(0, slots.length - 1));
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        stepPage(direction === 'rtl' && visualMode === 'paged' ? -1 : 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPage(direction === 'rtl' && visualMode === 'paged' ? 1 : -1);
      } else if (e.key === 'ArrowDown') {
        scrollContainerRef.current?.scrollBy({ top: 180, behavior: 'smooth' });
      } else if (e.key === 'ArrowUp') {
        scrollContainerRef.current?.scrollBy({ top: -180, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    activeOriginalPage,
    aiOpen,
    chaptersOpen,
    direction,
    filtersOpen,
    onClose,
    radialOpen,
    shortcutsOpen,
    slots.length,
    stepPage,
    thumbsOpen,
    toggleFullscreen,
    togglePageBookmark,
    visualMode,
  ]);

  // R11: Auto-scroll (vertical) & Auto-turn (paged)
  useEffect(() => {
    if (!autoActive) return;
    if (visualMode === 'vertical') {
      const speed = settings.manhwaPrefs.autoScrollSpeed || 1.5;
      let rafId = 0;
      const tick = () => {
        scrollContainerRef.current?.scrollBy({ top: speed * 1.1 });
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    }
    const sec = Math.max(2, Math.min(30, settings.mangaPrefs.autoTurnSeconds || 6));
    const timer = window.setInterval(() => stepPage(1), sec * 1000);
    return () => window.clearInterval(timer);
  }, [
    autoActive,
    settings.mangaPrefs.autoTurnSeconds,
    settings.manhwaPrefs.autoScrollSpeed,
    stepPage,
    visualMode,
  ]);

  // Track vertical scroll position -> active page & save progress
  useEffect(() => {
    if (visualMode !== 'vertical') return;
    const el = scrollContainerRef.current;
    if (el && work.scrollOffset > 0 && currentChapter?.id === work.currentChapterId) {
      el.scrollTo({ top: work.scrollOffset });
    }
  }, [currentChapter?.id, visualMode, work.currentChapterId, work.scrollOffset]);

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (autoActive) setAutoActive(false);
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
    const action = resolveTouchZoneAction(relX, relY, touchZones);

    if (action === 'menu') {
      setRadialOpen(true);
      setBarsVisible(true);
    } else if (action === 'bookmark') {
      void togglePageBookmark(activeOriginalPage);
    } else if (action === 'next') {
      stepPage(1);
    } else if (action === 'prev') {
      stepPage(-1);
    } else if (action === 'scroll_down') {
      scrollContainerRef.current?.scrollBy({ top: 320, behavior: 'smooth' });
    } else if (action === 'scroll_up') {
      scrollContainerRef.current?.scrollBy({ top: -320, behavior: 'smooth' });
    }
  };

  const toggleVisualMode = () => {
    const nextMode = visualMode === 'vertical' ? 'paged' : 'vertical';
    const preservedPage = activeOriginalPage;
    setVisualMode(nextMode);
    setSlotCursor(preservedPage);
    persistWorkConfig({ visualMode: nextMode });
    notifyToast(
      nextMode === 'vertical'
        ? 'Modo Webtoon contínuo ativado'
        : 'Modo Páginas (LTR/RTL) ativado'
    );
  };

  const filterEffects = buildVisualFilterEffects(filters);
  const spreadIndices = spreads[activeSpreadIdx] || [0];
  const orderedIndices =
    direction === 'rtl' && spreadIndices.length > 1 ? [...spreadIndices].reverse() : spreadIndices;
  const currentChapBookmarks = bookmarks.filter((b) => b.chapterId === currentChapter?.id);
  const isChapDone = Boolean(
    currentChapter && work.completedChapterIds?.includes(currentChapter.id)
  );

  return (
    <div
      ref={rootRef}
      data-testid="visual-reader"
      className={`fixed inset-0 z-50 flex flex-col select-none ${BG_MAP[background] || BG_MAP.black}`}
    >
      {/* Top Bar */}
      {barsVisible && (
        <header className="pt-safe z-30 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#100B0E]/95 px-3 py-2 text-xs text-[#F5EFF1] backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Voltar"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#080607] hover:border-[#E5092D]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold">{work.title}</h2>
              <p className="truncate text-[11px] text-[#A89DA2] tabular-nums">
                {currentChapter?.title} · Pág. {activeOriginalPage + 1}/{Math.max(1, pageIds.length)}
                {activeSlot?.half && activeSlot.half !== 'full'
                  ? ` (${activeSlot.half === 'left' ? 'Esq.' : 'Dir.'})`
                  : ''}
                {' · '}Pré-cache {bufferStatus.readyCount}/{bufferStatus.targetCount}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={toggleVisualMode}
              className="rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5 font-medium hover:border-[#E5092D]"
            >
              {visualMode === 'vertical' ? 'Webtoon' : 'Páginas'}
            </button>

            {visualMode === 'paged' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const nextDir = direction === 'rtl' ? 'ltr' : 'rtl';
                    setDirection(nextDir);
                    persistWorkConfig({ direction: nextDir });
                  }}
                  className="rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5 font-medium hover:border-[#E5092D]"
                >
                  {direction.toUpperCase()}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextLayout = layout === 'single' ? 'double' : 'single';
                    setLayout(nextLayout);
                    persistWorkConfig({ layout: nextLayout });
                  }}
                  aria-label="Página única ou dupla"
                  className={`flex h-9 items-center gap-1 rounded-lg border px-2 ${
                    layout === 'double'
                      ? 'border-[#E5092D] bg-[#390D18]'
                      : 'border-white/15 bg-[#080607]'
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{layout === 'double' ? 'Dupla' : 'Única'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextSplit = !autoSplit;
                    setAutoSplit(nextSplit);
                    persistWorkConfig({ autoSplitWidePages: nextSplit });
                    notifyToast(nextSplit ? 'Split de páginas largas ativo' : 'Split desativado');
                  }}
                  className={`hidden rounded-lg border px-2 py-1.5 sm:inline-block ${
                    autoSplit ? 'border-[#E5092D] bg-[#390D18]' : 'border-white/15 bg-[#080607]'
                  }`}
                  title={ptBR.reader.autoSplitLabel}
                >
                  Split
                </button>
              </>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <span className="text-[#A89DA2]">Larg. {panelWidth}px</span>
                <input
                  type="range"
                  min={480}
                  max={1100}
                  step={20}
                  value={panelWidth}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setPanelWidth(val);
                    persistWorkConfig({ panelWidth: val });
                  }}
                  aria-label="Largura Webtoon"
                  className="w-20 accent-[#E5092D]"
                />
                <span className="text-[#A89DA2]">Gap {panelGap}px</span>
                <input
                  type="range"
                  min={0}
                  max={24}
                  step={2}
                  value={panelGap}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setPanelGap(val);
                    persistWorkConfig({ panelGap: val });
                  }}
                  aria-label="Espaço entre painéis"
                  className="w-16 accent-[#E5092D]"
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setAutoActive((v) => !v);
                notifyToast(!autoActive ? 'Auto leitura iniciada (toque para pausar)' : 'Auto leitura pausada');
              }}
              aria-label="Auto leitura"
              className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                autoActive ? 'border-[#E5092D] bg-[#650D20]' : 'border-white/15 bg-[#080607]'
              }`}
            >
              {autoActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => void togglePageBookmark(activeOriginalPage)}
              aria-label="Marcar página atual"
              className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                currentChapBookmarks.some((b) => b.page === activeOriginalPage)
                  ? 'border-[#E5092D] bg-[#390D18] text-[#FF173D]'
                  : 'border-white/15 bg-[#080607]'
              }`}
            >
              <BookmarkIcon className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-label="Filtros visuais e brilho"
              className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                filtersOpen ? 'border-[#E5092D] bg-[#390D18]' : 'border-white/15 bg-[#080607]'
              }`}
            >
              <Sliders className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setThumbsOpen((v) => !v)}
              aria-label="Miniaturas e ir para página"
              className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                thumbsOpen ? 'border-[#E5092D] bg-[#390D18]' : 'border-white/15 bg-[#080607]'
              }`}
            >
              <Images className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setChaptersOpen((v) => !v)}
              aria-label="Capítulos"
              className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                chaptersOpen ? 'border-[#E5092D] bg-[#390D18]' : 'border-white/15 bg-[#080607]'
              }`}
            >
              <List className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              aria-label="Atalhos de teclado"
              className="hidden h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#080607] sm:flex"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label="Tela cheia"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#080607]"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
        </header>
      )}

      {/* Main Reading Stage */}
      <div
        ref={scrollContainerRef}
        onClick={handleStageClick}
        onTouchStart={(e) => {
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
          if (autoActive) setAutoActive(false);
        }}
        onTouchEnd={(e) => {
          if (visualMode === 'vertical' || touchStartXRef.current === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartXRef.current;
          touchStartXRef.current = null;
          if (Math.abs(dx) > 48) {
            const forward = dx < 0;
            stepPage(direction === 'rtl' ? (forward ? -1 : 1) : forward ? 1 : -1);
          }
        }}
        onScroll={() => {
          if (visualMode !== 'vertical' || !scrollContainerRef.current || !currentChapter) return;
          const el = scrollContainerRef.current;
          const ratio =
            el.scrollHeight > el.clientHeight
              ? el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)
              : 1;
          const estPage = Math.min(
            Math.max(0, pageIds.length - 1),
            Math.floor(ratio * pageIds.length)
          );
          if (estPage !== slotCursor) setSlotCursor(estPage);
          commitProgress(chapterIndex, estPage, el.scrollTop);
        }}
        className={`relative flex-1 overflow-auto ${
          visualMode === 'vertical'
            ? 'flex flex-col items-center px-1 py-2'
            : 'flex items-center justify-center p-2 sm:p-4'
        }`}
      >
        {visualMode === 'vertical' ? (
          <div className="flex flex-col items-center" style={{ gap: `${panelGap}px` }}>
            {pageIds.map((fid, idx) => (
              <VisualPageViewport
                key={fid}
                slot={{ fileId: fid, originalPageIndex: idx, half: 'full' }}
                fit="width"
                zoom={zoom}
                cssFilter={filterEffects.cssFilter}
                splitCutPoint={splitCutPoint}
                splitOverlapPct={splitOverlapPct}
                panelWidth={panelWidth}
                isVerticalMode
                onPageLoaded={handlePageLoaded}
              />
            ))}
          </div>
        ) : (
          <div className="flex max-w-full items-center justify-center gap-2">
            {orderedIndices.map((slotIdx) => {
              const slot = slots[slotIdx];
              if (!slot) return null;
              return (
                <VisualPageViewport
                  key={`${slot.fileId}-${slot.half}-${slotIdx}`}
                  slot={slot}
                  fit={fit}
                  zoom={zoom}
                  cssFilter={filterEffects.cssFilter}
                  splitCutPoint={splitCutPoint}
                  splitOverlapPct={splitOverlapPct}
                  onPageLoaded={handlePageLoaded}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Warmth & OS-independent Brightness Dimmer Overlay (R5) */}
      {filterEffects.warmthRgba && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-20"
          style={{ backgroundColor: filterEffects.warmthRgba, mixBlendMode: 'multiply' }}
        />
      )}
      {filterEffects.dimOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-20 bg-black"
          style={{ opacity: filterEffects.dimOpacity }}
        />
      )}

      {/* Bottom Slider & Quick Controls */}
      {barsVisible && (
        <footer className="pb-safe z-30 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#100B0E]/95 px-4 py-2 text-xs text-[#F5EFF1]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => stepPage(-1)}
              aria-label="Página anterior"
              className="rounded-lg border border-white/15 bg-[#080607] p-1.5 hover:border-[#E5092D]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="range"
              min={0}
              max={Math.max(0, (visualMode === 'vertical' ? pageIds.length : spreads.length) - 1)}
              value={visualMode === 'vertical' ? activeOriginalPage : activeSpreadIdx}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (visualMode === 'vertical') {
                  setSlotCursor(val);
                  if (scrollContainerRef.current && pageIds.length > 1) {
                    const maxScroll =
                      scrollContainerRef.current.scrollHeight -
                      scrollContainerRef.current.clientHeight;
                    scrollContainerRef.current.scrollTo({
                      top: (val / (pageIds.length - 1)) * maxScroll,
                      behavior: 'smooth',
                    });
                  }
                } else {
                  const firstSlot = spreads[val]?.[0] ?? 0;
                  setSlotCursor(firstSlot);
                  commitProgress(chapterIndex, slots[firstSlot]?.originalPageIndex ?? 0);
                }
              }}
              className="w-36 sm:w-64 accent-[#E5092D]"
            />
            <button
              type="button"
              onClick={() => stepPage(1)}
              aria-label="Próxima página"
              className="rounded-lg border border-white/15 bg-[#080607] p-1.5 hover:border-[#E5092D]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {onToggleChapterCompleted && currentChapter && (
              <button
                type="button"
                onClick={() => onToggleChapterCompleted(currentChapter.id)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 ${
                  isChapDone
                    ? 'border-[#E5092D] bg-[#650D20] text-white'
                    : 'border-white/15 bg-[#080607] text-[#A89DA2]'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{isChapDone ? 'Cap. concluído' : 'Concluir cap.'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setRadialOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1 text-[#F5EFF1] hover:border-[#E5092D]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#FF173D]" /> Menu (M)
            </button>
          </div>
        </footer>
      )}

      {/* Chapter Drawer */}
      {chaptersOpen && (
        <aside
          className="fixed left-3 top-16 z-50 max-h-[75vh] w-72 overflow-y-auto rounded-2xl border border-[#650D20] bg-[#100B0E]/96 p-4 text-xs shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
            <span className="font-semibold">Capítulos ({chapters.length})</span>
            <button type="button" onClick={() => setChaptersOpen(false)} aria-label="Fechar capítulos">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-1.5">
            {chapters.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setChapterIndex(idx);
                  setSlotCursor(0);
                  setChaptersOpen(false);
                  commitProgress(idx, 0);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left ${
                  idx === chapterIndex ? 'bg-[#650D20] text-white' : 'hover:bg-white/10'
                }`}
              >
                <span className="truncate">{ch.title}</span>
                {work.completedChapterIds?.includes(ch.id) && (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#FF173D]" />
                )}
              </button>
            ))}
          </div>
        </aside>
      )}

      {filtersOpen && (
        <ReaderFilterDrawer
          filters={filters}
          touchZones={touchZones}
          hasPerWorkOverride={Boolean(work.readerConfig)}
          onChangeFilters={(next, perWorkOnly) => {
            setFilters(next);
            if (perWorkOnly) {
              persistWorkConfig({ visualFilters: next });
            } else {
              onUpdateSettings({ ...settings, visualFilters: next });
            }
          }}
          onChangeTouchZones={(next, perWorkOnly) => {
            setTouchZones(next);
            if (perWorkOnly) {
              persistWorkConfig({ touchZones: next });
            } else {
              onUpdateSettings({ ...settings, touchZones: next });
            }
          }}
          onResetWorkOverride={() => {
            onSaveWorkOverride(undefined);
            setFilters(settings.visualFilters);
            setTouchZones(settings.touchZones);
            notifyToast('Ajustes desta obra restaurados para o padrão global.');
          }}
          onClose={() => setFiltersOpen(false)}
        />
      )}

      {thumbsOpen && (
        <ReaderThumbnailStrip
          pageIds={pageIds}
          activePage={activeOriginalPage}
          chapterBookmarks={currentChapBookmarks}
          onSelectPage={(idx) => {
            const targetSlot = slots.findIndex((s) => s.originalPageIndex === idx);
            setSlotCursor(targetSlot >= 0 ? targetSlot : idx);
            commitProgress(chapterIndex, idx);
            setThumbsOpen(false);
          }}
          onTogglePageBookmark={(idx) => void togglePageBookmark(idx)}
          onClose={() => setThumbsOpen(false)}
        />
      )}

      <ReaderRadialMenu
        open={radialOpen}
        visualMode={visualMode}
        direction={direction}
        autoScrollActive={autoActive}
        onToggleVisualMode={toggleVisualMode}
        onToggleDirection={() => {
          const nextDir = direction === 'rtl' ? 'ltr' : 'rtl';
          setDirection(nextDir);
          persistWorkConfig({ direction: nextDir });
        }}
        onOpenFilters={() => setFiltersOpen(true)}
        onOpenChapters={() => setChaptersOpen(true)}
        onOpenThumbnails={() => setThumbsOpen(true)}
        onToggleAutoScroll={() => setAutoActive((v) => !v)}
        onOpenAi={() => setAiOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onClose={() => setRadialOpen(false)}
      />

      <ReaderAiModal
        open={aiOpen}
        aiConfig={settings.aiConfig}
        workTitle={work.title}
        chapterTitle={currentChapter?.title || ''}
        contextExcerpt={`Obra visual: ${work.title}. Capítulo ${currentChapter?.title || ''}, página ${activeOriginalPage + 1} de ${pageIds.length}. ${work.description || ''}`}
        onClose={() => setAiOpen(false)}
      />

      <ReaderShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <ReaderOnboardingModal
        open={onboardingOpen}
        onComplete={() => {
          setOnboardingOpen(false);
          onUpdateSettings({ ...settings, hasSeenReaderOnboarding: true });
        }}
      />

      {/* U3: Non-blocking toast inside reader */}
      {readerToast && (
        <div
          role="status"
          className="gothic-panel-crimson fixed bottom-16 left-1/2 z-[55] -translate-x-1/2 px-4 py-2 text-xs font-medium text-[#F5EFF1] shadow-2xl"
        >
          {readerToast}
        </div>
      )}
    </div>
  );
};
