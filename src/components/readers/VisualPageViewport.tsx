import React, { useEffect, useState } from 'react';
import { bitmapCacheService } from '../../services/bitmapCacheService';
import type { VirtualPageSlot } from '../../utils/readerMath';

interface VisualPageViewportProps {
  slot: VirtualPageSlot;
  fit: 'width' | 'height' | 'original';
  zoom: number;
  cssFilter: string;
  splitCutPoint: number;
  splitOverlapPct: number;
  panelWidth?: number;
  isVerticalMode?: boolean;
  onPageLoaded?: (fileId: string, dims: { width: number; height: number }) => void;
}

export const VisualPageViewport: React.FC<VisualPageViewportProps> = ({
  slot,
  fit,
  zoom,
  cssFilter,
  splitCutPoint,
  splitOverlapPct,
  panelWidth = 800,
  isVerticalMode = false,
  onPageLoaded,
}) => {
  const [pageData, setPageData] = useState<{
    url: string;
    width: number;
    height: number;
  } | null>(() => {
    const cached = bitmapCacheService.getCached(slot.fileId);
    return cached ? { url: cached.url, width: cached.width, height: cached.height } : null;
  });

  useEffect(() => {
    let active = true;
    const cached = bitmapCacheService.getCached(slot.fileId);
    if (cached) {
      setPageData({ url: cached.url, width: cached.width, height: cached.height });
      onPageLoaded?.(slot.fileId, { width: cached.width, height: cached.height });
      return () => {
        active = false;
      };
    }

    bitmapCacheService.loadPage(slot.fileId).then((entry) => {
      if (!active || !entry) return;
      setPageData({ url: entry.url, width: entry.width, height: entry.height });
      onPageLoaded?.(slot.fileId, { width: entry.width, height: entry.height });
    });

    return () => {
      active = false;
    };
  }, [onPageLoaded, slot.fileId]);

  if (!pageData) {
    return (
      <div
        className={`gothic-skeleton rounded ${
          isVerticalMode ? 'h-[70vh] w-full max-w-[780px]' : 'h-[75vh] w-[52vw] max-w-[540px]'
        }`}
      />
    );
  }

  // Vertical continuous webtoon panel
  if (isVerticalMode) {
    return (
      <img
        src={pageData.url}
        alt={`Página ${slot.originalPageIndex + 1}`}
        draggable={false}
        style={{
          width: `${Math.round(panelWidth * (zoom / 100))}px`,
          maxWidth: '100%',
          filter: cssFilter === 'none' ? undefined : cssFilter,
        }}
        className="block h-auto select-none"
      />
    );
  }

  // R2: Split half view for wide landscape spreads (double-page comic/manga)
  if (slot.half !== 'full') {
    const halfRatio =
      slot.half === 'left'
        ? Math.min(0.9, (splitCutPoint + splitOverlapPct) / 100)
        : Math.min(0.9, (100 - splitCutPoint + splitOverlapPct) / 100);
    const sliceAspect = Math.max(0.4, (pageData.width * halfRatio) / Math.max(1, pageData.height));
    const scaleFactor = zoom / 100;
    const heightCss =
      fit === 'height'
        ? `${Math.round(82 * scaleFactor)}vh`
        : fit === 'original'
          ? `${Math.round(pageData.height * scaleFactor)}px`
          : `${Math.round(78 * scaleFactor)}vh`;

    return (
      <div
        data-split-half={slot.half}
        style={{
          height: heightCss,
          aspectRatio: String(sliceAspect),
          maxWidth: '94vw',
        }}
        className="relative overflow-hidden rounded shadow-2xl"
      >
        <img
          src={pageData.url}
          alt={`Página ${slot.originalPageIndex + 1} (${slot.half === 'left' ? 'esquerda' : 'direita'})`}
          draggable={false}
          style={{
            width: `${Math.round((1 / halfRatio) * 100)}%`,
            height: '100%',
            maxWidth: 'none',
            objectFit: 'cover',
            objectPosition: slot.half === 'left' ? 'left center' : 'right center',
            filter: cssFilter === 'none' ? undefined : cssFilter,
          }}
          className="block select-none"
        />
      </div>
    );
  }

  const sizeClass =
    fit === 'width'
      ? 'w-full max-w-5xl h-auto'
      : fit === 'height'
        ? 'max-h-[84vh] w-auto max-w-full'
        : 'w-auto max-w-none';

  return (
    <img
      src={pageData.url}
      alt={`Página ${slot.originalPageIndex + 1}`}
      draggable={false}
      style={{
        transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
        transformOrigin: 'center center',
        filter: cssFilter === 'none' ? undefined : cssFilter,
      }}
      className={`${sizeClass} select-none rounded shadow-2xl transition-transform duration-150`}
    />
  );
};
