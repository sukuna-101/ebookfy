import React, { useEffect, useState } from 'react';
import { Bookmark as BookmarkIcon, CornerDownLeft, X } from 'lucide-react';
import { bitmapCacheService } from '../../services/bitmapCacheService';
import type { Bookmark } from '../../types/ebookfy';

interface ReaderThumbnailStripProps {
  pageIds: string[];
  activePage: number;
  chapterBookmarks: Bookmark[];
  onSelectPage: (idx: number) => void;
  onTogglePageBookmark: (idx: number) => void;
  onClose: () => void;
}

const StripThumb: React.FC<{
  fileId: string;
  pageNumber: number;
  active: boolean;
  bookmarked: boolean;
  onSelect: () => void;
}> = ({ fileId, pageNumber, active, bookmarked, onSelect }) => {
  const [url, setUrl] = useState<string | null>(() => bitmapCacheService.getCached(fileId)?.url || null);

  useEffect(() => {
    let activeFlag = true;
    bitmapCacheService.loadPage(fileId).then((entry) => {
      if (activeFlag && entry) setUrl(entry.url);
    });
    return () => {
      activeFlag = false;
    };
  }, [fileId]);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`relative flex w-16 shrink-0 flex-col items-center gap-1 rounded-lg border p-1 transition ${
        active ? 'border-[#E5092D] bg-[#390D18]/70' : 'border-white/10 bg-[#080607]'
      }`}
    >
      {url ? (
        <img
          src={url}
          alt={`Miniatura ${pageNumber}`}
          className="h-20 w-full rounded object-cover"
          draggable={false}
        />
      ) : (
        <div className="gothic-skeleton h-20 w-full rounded" />
      )}
      <span className="tabular-nums text-[10px] text-[#A89DA2]">{pageNumber}</span>
      {bookmarked && (
        <span className="absolute right-1 top-1 rounded bg-[#E5092D] p-0.5 text-white">
          <BookmarkIcon className="h-2.5 w-2.5 fill-current" />
        </span>
      )}
    </button>
  );
};

export const ReaderThumbnailStrip: React.FC<ReaderThumbnailStripProps> = ({
  pageIds,
  activePage,
  chapterBookmarks,
  onSelectPage,
  onTogglePageBookmark,
  onClose,
}) => {
  const [jumpInput, setJumpInput] = useState(String(activePage + 1));
  const bookmarkedPages = new Set(chapterBookmarks.map((b) => b.page));

  const handleJump = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(jumpInput, 10);
    if (!Number.isNaN(num)) {
      const clamped = Math.max(0, Math.min(pageIds.length - 1, num - 1));
      onSelectPage(clamped);
    }
  };

  return (
    <section
      aria-label="Galeria de miniaturas e navegação por página"
      className="fixed bottom-16 left-3 right-3 z-50 mx-auto max-w-4xl rounded-2xl border border-[#650D20] bg-[#100B0E]/96 p-3.5 text-xs text-[#F5EFF1] shadow-2xl backdrop-blur-md"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <form onSubmit={handleJump} className="flex items-center gap-1.5">
          <label htmlFor="jump-page-input" className="text-[#A89DA2]">
            Ir para página:
          </label>
          <input
            id="jump-page-input"
            type="number"
            min={1}
            max={Math.max(1, pageIds.length)}
            value={jumpInput}
            onChange={(e) => setJumpInput(e.target.value)}
            className="w-16 rounded border border-white/15 bg-[#080607] px-2 py-1 text-xs tabular-nums text-[#F5EFF1]"
          />
          <button
            type="submit"
            className="gothic-btn-primary inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px]"
          >
            <CornerDownLeft className="h-3 w-3" /> Ir
          </button>
        </form>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onTogglePageBookmark(activePage)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
              bookmarkedPages.has(activePage)
                ? 'border-[#E5092D] bg-[#650D20] text-white'
                : 'border-white/15 bg-[#080607] text-[#F5EFF1]'
            }`}
          >
            <BookmarkIcon className="h-3 w-3" />
            {bookmarkedPages.has(activePage) ? 'Página marcada' : 'Marcar pág. atual'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar miniaturas"
            className="rounded p-1 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {pageIds.slice(0, 60).map((fid, idx) => (
          <StripThumb
            key={fid}
            fileId={fid}
            pageNumber={idx + 1}
            active={idx === activePage}
            bookmarked={bookmarkedPages.has(idx)}
            onSelect={() => onSelectPage(idx)}
          />
        ))}
      </div>
    </section>
  );
};
