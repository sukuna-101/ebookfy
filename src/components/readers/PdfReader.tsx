import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  ArrowLeft,
  Bookmark as BookmarkIcon,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  LayoutGrid,
  Maximize2,
  Minimize2,
  RotateCw,
  Search,
  Sliders,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { dbRepo } from '../../db/ebookfyDb';
import type {
  AppSettings,
  Bookmark,
  Chapter,
  PdfReaderPrefs,
  VisualFilterConfig,
  Work,
} from '../../types/ebookfy';
import { buildVisualFilterEffects } from '../../utils/readerMath';
import { ReaderFilterDrawer } from './ReaderFilterDrawer';
import { ReaderShortcutsModal } from './ReaderOnboardingModal';

if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `${import.meta.env.BASE_URL}pdf.worker.min.mjs`;
}

interface PdfReaderProps {
  work: Work;
  chapters: Chapter[];
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onSaveProgress: (chapterId: string, page: number, scrollOffset: number, progressPct: number) => void;
  onBookmarksChanged?: () => void;
  onClose: () => void;
}

const PdfPageCanvas: React.FC<{
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  fit: PdfReaderPrefs['fit'];
  zoom: number;
  manualRotation: number;
  cssFilter: string;
  containerWidth: number;
  containerHeight: number;
}> = ({
  pdfDoc,
  pageNumber,
  fit,
  zoom,
  manualRotation,
  cssFilter,
  containerWidth,
  containerHeight,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dimensions, setDimensions] = useState({ w: 600, h: 850, orientation: 'retrato' });

  useEffect(() => {
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    (async () => {
      const page = await pdfDoc.getPage(pageNumber);
      if (cancelled) return;
      const effectiveRotation = (page.rotate + manualRotation) % 360;
      const baseViewport = page.getViewport({ scale: 1, rotation: effectiveRotation });
      const orientation = baseViewport.width > baseViewport.height ? 'paisagem' : 'retrato';

      let targetScale = zoom / 100;
      if (fit === 'width' && containerWidth > 60) {
        targetScale = ((containerWidth - 48) / baseViewport.width) * (zoom / 100);
      } else if (fit === 'page' && containerWidth > 60 && containerHeight > 80) {
        const scaleW = (containerWidth - 48) / baseViewport.width;
        const scaleH = (containerHeight - 36) / baseViewport.height;
        targetScale = Math.min(scaleW, scaleH) * (zoom / 100);
      }
      targetScale = Math.max(0.25, Math.min(3.5, targetScale));

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: targetScale * dpr, rotation: effectiveRotation });
      if (!cancelled) {
        setDimensions({
          w: Math.round(viewport.width / dpr),
          h: Math.round(viewport.height / dpr),
          orientation,
        });
      }

      const canvas = canvasRef.current;
      if (!canvas || cancelled) return;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      renderTask = page.render({ canvasContext: ctx, viewport, canvas });
      await renderTask.promise;
    })().catch(() => undefined);

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [containerHeight, containerWidth, fit, manualRotation, pageNumber, pdfDoc, zoom]);

  return (
    <div className="flex flex-col items-center gap-1">
      <canvas
        ref={canvasRef}
        data-page-number={pageNumber}
        data-orientation={dimensions.orientation}
        style={{
          width: `${dimensions.w}px`,
          height: `${dimensions.h}px`,
          filter: cssFilter === 'none' ? undefined : cssFilter,
        }}
        className="max-w-full rounded bg-white shadow-2xl"
      />
      <span className="tabular-nums text-[11px] text-[#A89DA2]">
        Página {pageNumber} · {dimensions.orientation}
      </span>
    </div>
  );
};

export const PdfReader: React.FC<PdfReaderProps> = ({
  work,
  chapters,
  settings,
  onUpdateSettings,
  onSaveProgress,
  onBookmarksChanged,
  onClose,
}) => {
  const [prefs, setPrefs] = useState<PdfReaderPrefs>(settings.pdfPrefs);
  const [filters, setFilters] = useState<VisualFilterConfig>(settings.visualFilters);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(work.totalPages || 1);
  const [currentPage, setCurrentPage] = useState(Math.max(1, work.currentPage || 1));
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<number[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [containerSize, setContainerSize] = useState({ w: 960, h: 720 });
  const [isFullscreen, setIsFullscreen] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const chapterId = chapters[0]?.id || 'pdf-main';

  useEffect(() => {
    dbRepo.getBookmarksForWork(work.id).then(setBookmarks);
  }, [work.id]);

  useEffect(() => {
    const updateSize = () => {
      if (stageRef.current) {
        setContainerSize({ w: stageRef.current.clientWidth, h: stageRef.current.clientHeight });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [showThumbnails]);

  useEffect(() => {
    let active = true;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;
    const fileId = chapters[0]?.pageFileIds[0];
    if (!fileId) return;

    dbRepo.getFile(fileId).then(async (file) => {
      if (!file || !active) return;
      const buf = await file.blob.arrayBuffer();
      loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
      const loadedDoc = await loadingTask.promise;
      if (!active) {
        await loadingTask.destroy();
        return;
      }
      setPdfDoc(loadedDoc);
      setNumPages(loadedDoc.numPages);
    });

    return () => {
      active = false;
      loadingTask?.destroy();
    };
  }, [chapters]);

  const updatePrefs = (next: Partial<PdfReaderPrefs>) => {
    const merged = { ...prefs, ...next };
    setPrefs(merged);
    onUpdateSettings({ ...settings, pdfPrefs: merged });
  };

  const goToPage = useCallback(
    (pageNum: number) => {
      const clamped = Math.max(1, Math.min(numPages, pageNum));
      setCurrentPage(clamped);
      const pct = Math.min(100, Math.max(1, Math.round((clamped / Math.max(1, numPages)) * 100)));
      onSaveProgress(chapterId, clamped, 0, pct);
    },
    [chapterId, numPages, onSaveProgress]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === '?') setShortcutsOpen((v) => !v);
      else if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') goToPage(currentPage + 1);
      else if (e.key === 'ArrowLeft') goToPage(currentPage - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentPage, goToPage, onClose]);

  const runPdfSearch = async () => {
    if (!pdfDoc || !searchQuery.trim()) return;
    const q = searchQuery.trim().toLowerCase();
    const hits: number[] = [];
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const textContent = await page.getTextContent();
      const text = textContent.items.map((item) => ('str' in item ? item.str : '')).join(' ').toLowerCase();
      if (text.includes(q)) hits.push(i);
    }
    setSearchHits(hits);
    if (hits.length > 0) goToPage(hits[0]);
  };

  const toggleBookmark = async () => {
    const existing = bookmarks.find((b) => b.page === currentPage);
    if (existing) {
      await dbRepo.deleteBookmark(existing.id);
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
    } else {
      const bm: Bookmark = {
        id: crypto.randomUUID(),
        workId: work.id,
        chapterId,
        page: currentPage,
        scrollOffset: 0,
        label: `Página ${currentPage}`,
        createdAt: Date.now(),
      };
      await dbRepo.saveBookmark(bm);
      setBookmarks((prev) => [bm, ...prev]);
    }
    onBookmarksChanged?.();
  };

  const filterEffects = buildVisualFilterEffects(filters);

  return (
    <div ref={rootRef} data-testid="pdf-reader" className="fixed inset-0 z-50 flex flex-col bg-[#080607] text-[#F5EFF1]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#100B0E] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={onClose} aria-label="Voltar" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#080607] hover:border-[#E5092D]">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold">{work.title}</h2>
            <p className="tabular-nums text-xs text-[#A89DA2]">Página {currentPage} de {numPages}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => setShowThumbnails((v) => !v)} aria-label="Miniaturas" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#080607]">
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => updatePrefs({ viewMode: prefs.viewMode === 'single' ? 'continuous' : 'single' })} className="rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5 text-xs">
            {prefs.viewMode === 'single' ? 'Única' : 'Contínuo'}
          </button>
          <button type="button" onClick={() => updatePrefs({ fit: prefs.fit === 'width' ? 'page' : 'width' })} className="rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5 text-xs">
            {prefs.fit === 'width' ? 'Largura' : 'Página'}
          </button>
          <button type="button" onClick={() => updatePrefs({ zoom: Math.max(50, prefs.zoom - 15) })} aria-label="Diminuir zoom" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#080607]">
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="tabular-nums text-xs text-[#A89DA2]">{prefs.zoom}%</span>
          <button type="button" onClick={() => updatePrefs({ zoom: Math.min(250, prefs.zoom + 15) })} aria-label="Aumentar zoom" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#080607]">
            <ZoomIn className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => updatePrefs({ manualRotation: ((prefs.manualRotation + 90) % 360) as 0 | 90 | 180 | 270 })} aria-label="Girar 90 graus" className="flex h-9 items-center gap-1 rounded-lg border border-white/15 bg-[#080607] px-2 text-xs">
            <RotateCw className="h-3.5 w-3.5" />
            <span className="tabular-nums">{prefs.manualRotation}°</span>
          </button>
          <button type="button" onClick={() => setFiltersOpen((v) => !v)} aria-label="Filtros visuais" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#080607]">
            <Sliders className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => void toggleBookmark()} aria-label="Marcar página" className={`flex h-9 w-9 items-center justify-center rounded-lg border ${bookmarks.some((b) => b.page === currentPage) ? 'border-[#E5092D] bg-[#390D18] text-[#FF173D]' : 'border-white/15 bg-[#080607]'}`}>
            <BookmarkIcon className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setSearchOpen((v) => !v)} aria-label="Buscar texto no PDF" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#080607]">
            <Search className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setShortcutsOpen(true)} aria-label="Atalhos" className="hidden h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#080607] sm:flex">
            <HelpCircle className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => { if (!document.fullscreenElement && rootRef.current) rootRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => undefined); else if (document.fullscreenElement) document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => undefined); }} aria-label="Tela cheia" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#080607]">
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {searchOpen && (
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-[#100B0E] px-4 py-2 text-xs">
          <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void runPdfSearch()} placeholder="Buscar texto no PDF..." className="w-64 rounded-lg border border-white/15 bg-[#080607] px-3 py-1.5 text-[#F5EFF1]" />
          <button type="button" onClick={() => void runPdfSearch()} className="gothic-btn-primary rounded-lg px-3 py-1.5 font-medium">Buscar</button>
          {searchHits.map((p) => (
            <button key={p} type="button" onClick={() => goToPage(p)} className={`rounded px-2 py-0.5 tabular-nums ${p === currentPage ? 'bg-[#E5092D] text-white' : 'bg-[#080607] text-[#A89DA2]'}`}>
              {p}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        {showThumbnails && (
          <aside className="w-48 shrink-0 space-y-2 overflow-y-auto border-r border-white/10 bg-[#100B0E] p-3">
            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
                <button key={p} type="button" onClick={() => goToPage(p)} className={`rounded-lg border py-2 text-xs tabular-nums ${p === currentPage ? 'border-[#E5092D] bg-[#390D18] text-white' : 'border-white/10 bg-[#080607] text-[#A89DA2]'}`}>
                  Pág. {p}
                </button>
              ))}
            </div>
          </aside>
        )}

        <div ref={stageRef} className="flex-1 overflow-auto bg-[#080607] p-4 sm:p-6">
          {!pdfDoc ? (
            <div className="flex h-full items-center justify-center text-sm text-[#A89DA2]">Renderizando documento PDF...</div>
          ) : prefs.viewMode === 'single' ? (
            <div className="flex min-h-full items-center justify-center">
              <PdfPageCanvas pdfDoc={pdfDoc} pageNumber={currentPage} fit={prefs.fit} zoom={prefs.zoom} manualRotation={prefs.manualRotation} cssFilter={filterEffects.cssFilter} containerWidth={containerSize.w} containerHeight={containerSize.h} />
            </div>
          ) : (
            <div className="flex flex-col items-center gap-6">
              {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
                <PdfPageCanvas key={p} pdfDoc={pdfDoc} pageNumber={p} fit={prefs.fit} zoom={prefs.zoom} manualRotation={prefs.manualRotation} cssFilter={filterEffects.cssFilter} containerWidth={containerSize.w} containerHeight={containerSize.h} />
              ))}
            </div>
          )}
        </div>
      </div>

      {filterEffects.dimOpacity > 0 && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-20 bg-black" style={{ opacity: filterEffects.dimOpacity }} />
      )}

      <footer className="flex items-center justify-center gap-4 border-t border-white/10 bg-[#100B0E] px-4 py-2 text-xs">
        <button type="button" disabled={currentPage <= 1} onClick={() => goToPage(currentPage - 1)} className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#080607] px-3 py-1.5 disabled:opacity-40">
          <ChevronLeft className="h-4 w-4" /> Anterior
        </button>
        <input type="range" min={1} max={Math.max(1, numPages)} value={currentPage} onChange={(e) => goToPage(Number(e.target.value))} className="w-48 sm:w-80 accent-[#E5092D]" />
        <button type="button" disabled={currentPage >= numPages} onClick={() => goToPage(currentPage + 1)} className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#080607] px-3 py-1.5 disabled:opacity-40">
          Próxima <ChevronRight className="h-4 w-4" />
        </button>
      </footer>

      {filtersOpen && (
        <ReaderFilterDrawer
          filters={filters}
          hasPerWorkOverride={false}
          onChangeFilters={(next) => {
            setFilters(next);
            onUpdateSettings({ ...settings, visualFilters: next });
          }}
          onClose={() => setFiltersOpen(false)}
        />
      )}

      <ReaderShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
};
export default PdfReader;
