import React from 'react';
import { Bookmark as BookmarkIcon, CheckCircle2, Trash2, X } from 'lucide-react';
import { ptBR } from '../../i18n/ptBR';
import type {
  BookFontFamily,
  BookReaderPrefs,
  Bookmark,
  Chapter,
  Work,
} from '../../types/ebookfy';

export const BOOK_THEME_STYLES: Record<
  BookReaderPrefs['theme'],
  {
    label: string;
    bg: string;
    header: string;
    drawer: string;
    headingBorder: string;
    muted: string;
    isDark: boolean;
  }
> = {
  dark: {
    label: ptBR.reader.themes['dark-gothic'],
    bg: 'bg-[#080607] text-[#F5EFF1]',
    header: 'border-white/10 bg-[#100B0E] text-[#F5EFF1]',
    drawer: 'border-white/10 bg-[#100B0E] text-[#F5EFF1]',
    headingBorder: 'border-[#650D20]/60 text-[#F5EFF1]',
    muted: 'text-[#A89DA2]',
    isDark: true,
  },
  oled: {
    label: ptBR.reader.themes.oled,
    bg: 'bg-black text-[#F5EFF1]',
    header: 'border-white/10 bg-black text-[#F5EFF1]',
    drawer: 'border-white/15 bg-[#080607] text-[#F5EFF1]',
    headingBorder: 'border-[#650D20]/70 text-[#F5EFF1]',
    muted: 'text-[#A89DA2]',
    isDark: true,
  },
  sepia: {
    label: ptBR.reader.themes.sepia,
    bg: 'bg-[#F2E7D3] text-[#2C2118]',
    header: 'border-[#D9C7A7] bg-[#EADBC1] text-[#2C2118]',
    drawer: 'border-[#D9C7A7] bg-[#EFE3CE] text-[#2C2118]',
    headingBorder: 'border-[#B69870] text-[#2C2118]',
    muted: 'text-[#6A5742]',
    isDark: false,
  },
  paper: {
    label: ptBR.reader.themes.paper,
    bg: 'bg-[#F5F2EA] text-[#24201C]',
    header: 'border-stone-300 bg-[#EDE8DC] text-[#24201C]',
    drawer: 'border-stone-300 bg-[#F2EEE4] text-[#24201C]',
    headingBorder: 'border-stone-400 text-[#24201C]',
    muted: 'text-stone-600',
    isDark: false,
  },
  light: {
    label: ptBR.reader.themes.light,
    bg: 'bg-[#FAF8F5] text-[#1C1917]',
    header: 'border-stone-200 bg-white/95 text-stone-900',
    drawer: 'border-stone-200 bg-white text-stone-900',
    headingBorder: 'border-stone-300 text-stone-900',
    muted: 'text-stone-500',
    isDark: false,
  },
};

const FONT_OPTIONS: Array<{ id: BookFontFamily; label: string }> = [
  { id: 'literata', label: 'Literata' },
  { id: 'merriweather', label: 'Merriweather' },
  { id: 'lxgw', label: 'LXGW WenKai' },
  { id: 'serif', label: 'Cormorant' },
  { id: 'sans', label: 'Jakarta Sans' },
  { id: 'mono', label: 'Mono' },
];

interface BookReaderDrawersProps {
  drawer: 'none' | 'toc' | 'search' | 'bookmarks' | 'settings';
  work: Work;
  chapters: Chapter[];
  chapterIndex: number;
  prefs: BookReaderPrefs;
  searchQuery: string;
  searchMatches: Array<{ chapterIndex: number; title: string; excerpt: string }>;
  bookmarks: Bookmark[];
  noteInput: string;
  onChangeSearch: (q: string) => void;
  onChangeNoteInput: (txt: string) => void;
  onGoToChapter: (idx: number, scrollOffset?: number) => void;
  onAddBookmark: (excerpt?: string, note?: string) => void;
  onRemoveBookmark: (id: string) => void;
  onUpdatePrefs: (patch: Partial<BookReaderPrefs>) => void;
  onClose: () => void;
}

export const BookReaderDrawers: React.FC<BookReaderDrawersProps> = ({
  drawer,
  work,
  chapters,
  chapterIndex,
  prefs,
  searchQuery,
  searchMatches,
  bookmarks,
  noteInput,
  onChangeSearch,
  onChangeNoteInput,
  onGoToChapter,
  onAddBookmark,
  onRemoveBookmark,
  onUpdatePrefs,
  onClose,
}) => {
  if (drawer === 'none') return null;
  const themeStyle = BOOK_THEME_STYLES[prefs.theme] || BOOK_THEME_STYLES.dark;
  const isDark = themeStyle.isDark;

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-black/50 md:hidden"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`pb-safe fixed inset-x-0 bottom-0 z-40 max-h-[75vh] w-full shrink-0 overflow-y-auto rounded-t-2xl border-t p-4 shadow-2xl md:static md:max-h-none md:w-80 md:rounded-none md:border-l md:border-t-0 ${themeStyle.drawer}`}
      >
        <div className="mb-4 flex items-center justify-between border-b border-current/10 pb-2">
          <h3 className="text-sm font-semibold">
            {drawer === 'toc' && 'Sumário'}
            {drawer === 'search' && 'Busca textual'}
            {drawer === 'bookmarks' && 'Marcadores e Anotações'}
            {drawer === 'settings' && 'Tipografia & Aparência'}
          </h3>
          <button type="button" onClick={onClose} aria-label="Fechar painel">
            <X className="h-4 w-4" />
          </button>
        </div>

        {drawer === 'toc' && (
          <div className="space-y-1">
            {chapters.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  onGoToChapter(idx);
                  onClose();
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs ${
                  idx === chapterIndex ? 'bg-[#650D20] text-white' : 'hover:bg-current/10 opacity-85'
                }`}
              >
                <span className="truncate">{ch.title}</span>
                {work.completedChapterIds?.includes(ch.id) && (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#FF173D]" />
                )}
              </button>
            ))}
          </div>
        )}

        {drawer === 'search' && (
          <div className="space-y-3">
            <input
              type="search"
              placeholder="Buscar palavra ou frase..."
              value={searchQuery}
              onChange={(e) => onChangeSearch(e.target.value)}
              className={`w-full rounded-lg border px-3 py-2 text-xs ${
                isDark ? 'border-white/15 bg-[#080607] text-[#F5EFF1]' : 'border-current/20 bg-white/80'
              }`}
            />
            <div className="space-y-2">
              {searchMatches.map((m, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onGoToChapter(m.chapterIndex)}
                  className="w-full rounded-lg border border-current/15 p-2.5 text-left text-xs hover:border-[#E5092D]"
                >
                  <div className="font-semibold text-[#E5092D]">{m.title}</div>
                  <p className="mt-1 line-clamp-3 opacity-80">{m.excerpt}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {drawer === 'bookmarks' && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => onAddBookmark()}
              className="gothic-btn-primary flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium"
            >
              <BookmarkIcon className="h-3.5 w-3.5" /> Marcar capítulo atual
            </button>
            <textarea
              rows={2}
              placeholder="Escreva uma anotação sobre este capítulo..."
              value={noteInput}
              onChange={(e) => onChangeNoteInput(e.target.value)}
              className={`w-full rounded-lg border px-2.5 py-2 text-xs ${
                isDark ? 'border-white/15 bg-[#080607] text-[#F5EFF1]' : 'border-current/20 bg-white/80'
              }`}
            />
            <button
              type="button"
              disabled={!noteInput.trim()}
              onClick={() => onAddBookmark(undefined, noteInput)}
              className="w-full rounded-lg border border-[#650D20] bg-[#390D18]/80 py-1.5 text-xs font-medium text-[#F5EFF1] disabled:opacity-40"
            >
              Salvar anotação pessoal
            </button>
            <div className="space-y-2">
              {bookmarks.map((bm) => (
                <div key={bm.id} className="rounded-lg border border-current/15 p-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onGoToChapter(bm.page, bm.scrollOffset)}
                      className="text-left font-medium hover:text-[#E5092D]"
                    >
                      {bm.label}
                    </button>
                    <button type="button" onClick={() => onRemoveBookmark(bm.id)} aria-label="Remover marcador">
                      <Trash2 className="h-3.5 w-3.5 opacity-60 hover:text-[#E5092D]" />
                    </button>
                  </div>
                  {bm.excerpt && (
                    <p className="mt-1.5 border-l-2 border-[#E5092D]/60 pl-2 italic opacity-80">
                      "{bm.excerpt}"
                    </p>
                  )}
                  {bm.note && <p className="mt-1.5 opacity-90">{bm.note}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {drawer === 'settings' && (
          <div className="space-y-4 text-xs">
            <div>
              <span className="mb-1.5 block opacity-70">Tema de leitura</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['dark', 'oled', 'sepia', 'paper', 'light'] as const).map((tKey) => (
                  <button
                    key={tKey}
                    type="button"
                    onClick={() => onUpdatePrefs({ theme: tKey })}
                    className={`rounded-lg border py-1.5 font-medium ${
                      prefs.theme === tKey ? 'border-[#E5092D] bg-[#650D20] text-white' : 'border-current/15'
                    }`}
                  >
                    {BOOK_THEME_STYLES[tKey].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block opacity-70">Fonte editorial</span>
              <div className="grid grid-cols-2 gap-1.5">
                {FONT_OPTIONS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onUpdatePrefs({ fontFamily: f.id })}
                    className={`rounded-lg border py-1.5 ${
                      prefs.fontFamily === f.id
                        ? 'border-[#E5092D] bg-[#650D20] text-white'
                        : 'border-current/15'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-1">
              <div className="flex justify-between">
                <span className="opacity-70">Tamanho da fonte</span>
                <span className="tabular-nums">{prefs.fontSize}px</span>
              </div>
              <input
                type="range"
                min={12}
                max={36}
                value={prefs.fontSize}
                onChange={(e) => onUpdatePrefs({ fontSize: Number(e.target.value) })}
                className="w-full accent-[#E5092D]"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between">
                <span className="opacity-70">Espaçamento de linha</span>
                <span className="tabular-nums">{prefs.lineHeight.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={1.0}
                max={2.0}
                step={0.05}
                value={prefs.lineHeight}
                onChange={(e) => onUpdatePrefs({ lineHeight: Number(e.target.value) })}
                className="w-full accent-[#E5092D]"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between">
                <span className="opacity-70">Largura da coluna</span>
                <span className="tabular-nums">{prefs.measureCh || 64} ch</span>
              </div>
              <input
                type="range"
                min={40}
                max={80}
                step={2}
                value={prefs.measureCh || 64}
                onChange={(e) => onUpdatePrefs({ measureCh: Number(e.target.value) })}
                className="w-full accent-[#E5092D]"
              />
            </label>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onUpdatePrefs({ align: prefs.align === 'left' ? 'justify' : 'left' })}
                className="rounded-lg border border-current/20 py-1.5"
              >
                {prefs.align === 'left' ? 'Alinhar: Esquerda' : 'Alinhar: Justificado'}
              </button>
              <button
                type="button"
                onClick={() => onUpdatePrefs({ columns: (prefs.columns || 1) === 1 ? 2 : 1 })}
                className="rounded-lg border border-current/20 py-1.5"
              >
                {(prefs.columns || 1) === 2 ? '2 Colunas (Tablet)' : '1 Coluna'}
              </button>
            </div>
          </div>
        )}
      </aside>
    </>
  );
};
