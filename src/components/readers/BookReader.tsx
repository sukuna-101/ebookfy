import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark as BookmarkIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  List,
  Moon,
  Search,
  Settings,
  Sliders,
  Sparkles,
  Square,
  Sun,
  Volume2,
} from 'lucide-react';
import { dbRepo } from '../../db/ebookfyDb';
import { ttsService } from '../../services/ttsService';
import type {
  AppSettings,
  BookReaderPrefs,
  Bookmark,
  Chapter,
  HighlightColor,
  VisualFilterConfig,
  Work,
} from '../../types/ebookfy';
import {
  buildVisualFilterEffects,
  computeRemainingMinutes,
  splitTextIntoSentences,
} from '../../utils/readerMath';
import { BOOK_THEME_STYLES, BookReaderDrawers } from './BookReaderDrawers';
import { BookSelectionMenu } from './BookSelectionMenu';
import { ReaderAiModal } from './ReaderAiModal';
import { ReaderFilterDrawer } from './ReaderFilterDrawer';
import { ReaderOnboardingModal, ReaderShortcutsModal } from './ReaderOnboardingModal';

interface BookReaderProps {
  work: Work;
  chapters: Chapter[];
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onSaveWorkOverride: (override: Work['readerConfig']) => void;
  onSaveProgress: (chapterId: string, page: number, scrollOffset: number, progressPct: number) => void;
  onToggleChapterCompleted?: (chapterId: string) => void;
  onBookmarksChanged?: () => void;
  onClose: () => void;
}

const FONT_CLASS_MAP: Record<BookReaderPrefs['fontFamily'], string> = {
  literata: 'font-book-literata',
  merriweather: 'font-book-merriweather',
  lxgw: 'font-book-lxgw',
  serif: 'font-gothic-serif',
  sans: 'font-sans',
  mono: 'font-mono',
};

export const BookReader: React.FC<BookReaderProps> = ({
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
  const [prefs, setPrefs] = useState<BookReaderPrefs>(settings.bookPrefs);
  const [filters, setFilters] = useState<VisualFilterConfig>(
    work.readerConfig?.visualFilters || settings.visualFilters
  );
  const [chapterIndex, setChapterIndex] = useState(() => {
    const idx = chapters.findIndex((c) => c.id === work.currentChapterId);
    return idx >= 0 ? idx : 0;
  });
  const [drawer, setDrawer] = useState<'none' | 'toc' | 'search' | 'bookmarks' | 'settings'>('none');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(!settings.hasSeenReaderOnboarding);
  const [searchQuery, setSearchQuery] = useState('');
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [selectedSnippet, setSelectedSnippet] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [scrollRatio, setScrollRatio] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  // R16 TTS State
  const [ttsBarOpen, setTtsBarOpen] = useState(false);
  const [ttsPlaying, setTtsPlaying] = useState(false);
  const [ttsSentenceIdx, setTtsSentenceIdx] = useState<number>(-1);
  const [ttsSleepMin, setTtsSleepMin] = useState<number>(settings.tts.defaultSleepMin || 0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const currentChapter = chapters[chapterIndex] || chapters[0];
  const isChapterDone = Boolean(
    currentChapter && work.completedChapterIds?.includes(currentChapter.id)
  );

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  };

  useEffect(() => {
    dbRepo.getBookmarksForWork(work.id).then(setBookmarks);
    if (ttsService.isSupported()) {
      setVoices(ttsService.listVoices());
      window.speechSynthesis.onvoiceschanged = () => setVoices(ttsService.listVoices());
    }
    return () => {
      ttsService.stop();
    };
  }, [work.id]);

  useEffect(() => {
    if (scrollRef.current && work.scrollOffset > 0 && currentChapter?.id === work.currentChapterId) {
      scrollRef.current.scrollTo({ top: work.scrollOffset });
    }
  }, [currentChapter?.id, work.currentChapterId, work.scrollOffset]);

  const updatePrefs = (patch: Partial<BookReaderPrefs>) => {
    const merged = { ...prefs, ...patch };
    setPrefs(merged);
    onUpdateSettings({ ...settings, bookPrefs: merged });
  };

  const goToChapter = (idx: number, customScroll = 0) => {
    if (idx < 0 || idx >= chapters.length) return;
    ttsService.stop();
    setTtsPlaying(false);
    setTtsSentenceIdx(-1);
    setChapterIndex(idx);
    setScrollRatio(0);
    setTimeout(() => scrollRef.current?.scrollTo({ top: customScroll }), 20);
    const pct = Math.min(100, Math.max(1, Math.round(((idx + 1) / Math.max(1, chapters.length)) * 100)));
    onSaveProgress(chapters[idx].id, idx, customScroll, pct);
  };

  const sentences = useMemo(() => {
    if (currentChapter?.textContent) return splitTextIntoSentences(currentChapter.textContent);
    return [];
  }, [currentChapter]);

  const etaMinutes = useMemo(
    () => computeRemainingMinutes(chapters, chapterIndex, scrollRatio),
    [chapterIndex, chapters, scrollRatio]
  );

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: Array<{ chapterIndex: number; title: string; excerpt: string }> = [];
    chapters.forEach((ch, idx) => {
      const txt = ch.textContent || '';
      const pos = txt.toLowerCase().indexOf(q);
      if (pos >= 0) {
        results.push({
          chapterIndex: idx,
          title: ch.title,
          excerpt: `...${txt.slice(Math.max(0, pos - 35), pos + q.length + 75)}...`,
        });
      }
    });
    return results;
  }, [chapters, searchQuery]);

  const addBookmark = async (excerpt?: string, customNote?: string, color: HighlightColor = 'crimson') => {
    if (!currentChapter) return;
    const bm: Bookmark = {
      id: crypto.randomUUID(),
      workId: work.id,
      chapterId: currentChapter.id,
      page: chapterIndex,
      scrollOffset: scrollRef.current?.scrollTop || 0,
      label: excerpt
        ? `Destaque · ${currentChapter.title}`
        : customNote
          ? `Anotação · ${currentChapter.title}`
          : `Marcador · ${currentChapter.title}`,
      excerpt: excerpt || undefined,
      note: customNote?.trim() || undefined,
      color,
      createdAt: Date.now(),
    };
    await dbRepo.saveBookmark(bm);
    setBookmarks((prev) => [bm, ...prev]);
    setSelectedSnippet('');
    setNoteInput('');
    onBookmarksChanged?.();
    notify('Salvo em Anotações e Marcadores.');
  };

  const startTts = () => {
    if (!sentences.length) {
      notify('Sem texto disponível para narração neste capítulo.');
      return;
    }
    setTtsPlaying(true);
    if (ttsSleepMin > 0) {
      ttsService.setSleepTimer(ttsSleepMin, () => {
        setTtsPlaying(false);
        setTtsSentenceIdx(-1);
        notify('Temporizador TTS encerrado.');
      });
    }
    ttsService.speakSentences(
      sentences,
      Math.max(0, ttsSentenceIdx),
      { rate: settings.tts.rate, voiceUri: settings.tts.voiceUri },
      {
        onSentenceStart: (idx) => setTtsSentenceIdx(idx),
        onFinished: () => {
          setTtsPlaying(false);
          setTtsSentenceIdx(-1);
        },
        onError: (msg) => {
          setTtsPlaying(false);
          notify(msg);
        },
      }
    );
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '?') setShortcutsOpen((v) => !v);
      else if (e.key === 'Escape') {
        if (aiOpen || filtersOpen || shortcutsOpen) {
          setAiOpen(false);
          setFiltersOpen(false);
          setShortcutsOpen(false);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowRight') goToChapter(chapterIndex + 1);
      else if (e.key === 'ArrowLeft') goToChapter(chapterIndex - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const themeStyle = BOOK_THEME_STYLES[prefs.theme] || BOOK_THEME_STYLES.dark;
  const filterEffects = buildVisualFilterEffects(filters);

  return (
    <div
      data-testid="book-reader"
      className={`fixed inset-0 z-50 flex flex-col transition-colors duration-200 ${themeStyle.bg}`}
    >
      {/* Top Toolbar */}
      <header
        className={`pt-safe flex flex-wrap items-center justify-between gap-x-2 gap-y-2 border-b px-3 py-2 sm:flex-nowrap sm:px-4 ${themeStyle.header}`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Voltar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-current/20 hover:border-[#E5092D]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-semibold">{work.title}</h2>
            <p className={`truncate text-[11px] tabular-nums ${themeStyle.muted}`}>
              {currentChapter?.title} ({chapterIndex + 1}/{chapters.length}) · Faltam ~{etaMinutes} min
            </p>
          </div>
        </div>

        <div className="flex w-full shrink-0 items-center justify-between gap-1 sm:w-auto sm:justify-end">
          <button
            type="button"
            onClick={() => setTtsBarOpen((v) => !v)}
            aria-label="Ouvir livro (TTS)"
            className={`flex h-8 w-8 items-center justify-center rounded-lg border sm:h-9 sm:w-9 ${
              ttsPlaying || ttsBarOpen ? 'border-[#E5092D] bg-[#650D20] text-white' : 'border-current/20'
            }`}
          >
            <Volume2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setAiOpen(true)}
            aria-label="Pergunte ao seu livro (IA)"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-current/20 hover:border-[#E5092D] sm:h-9 sm:w-9"
          >
            <Sparkles className="h-4 w-4 text-[#FF173D]" />
          </button>
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-label="Filtros e brilho"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-current/20 sm:h-9 sm:w-9"
          >
            <Sliders className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const order: BookReaderPrefs['theme'][] = ['dark', 'oled', 'sepia', 'paper', 'light'];
              updatePrefs({ theme: order[(order.indexOf(prefs.theme) + 1) % order.length] });
            }}
            aria-label="Alternar tema do leitor"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-current/20 sm:h-9 sm:w-9"
          >
            {themeStyle.isDark ? <Sun className="h-3.5 w-3.5 text-amber-300" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setDrawer((d) => (d === 'toc' ? 'none' : 'toc'))}
            aria-label="Sumário"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-current/20 sm:h-9 sm:w-9"
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDrawer((d) => (d === 'search' ? 'none' : 'search'))}
            aria-label="Buscar no livro"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-current/20 sm:h-9 sm:w-9"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDrawer((d) => (d === 'bookmarks' ? 'none' : 'bookmarks'))}
            aria-label="Marcadores e destaques"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-current/20 sm:h-9 sm:w-9"
          >
            <BookmarkIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDrawer((d) => (d === 'settings' ? 'none' : 'settings'))}
            aria-label="Tipografia e aparência"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-current/20 sm:h-9 sm:w-9"
          >
            <Settings className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            aria-label="Atalhos"
            className="hidden h-9 w-9 items-center justify-center rounded-lg border border-current/20 sm:flex"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* R16: TTS Audio Bar */}
      {ttsBarOpen && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#100B0E] px-4 py-2 text-xs text-[#F5EFF1]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={ttsPlaying ? () => { ttsService.stop(); setTtsPlaying(false); } : startTts}
              className="gothic-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium"
            >
              {ttsPlaying ? <Square className="h-3 w-3" /> : <Volume2 className="h-3.5 w-3.5" />}
              {ttsPlaying ? 'Parar TTS' : 'Ouvir capítulo'}
            </button>
            <select
              aria-label="Velocidade da narração"
              value={settings.tts.rate}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  tts: { ...settings.tts, rate: Number(e.target.value) },
                })
              }
              className="rounded border border-white/15 bg-[#080607] px-2 py-1"
            >
              {[0.6, 0.8, 1.0, 1.25, 1.5, 2.0, 2.5].map((r) => (
                <option key={r} value={r}>
                  {r}x
                </option>
              ))}
            </select>
            <select
              aria-label="Voz TTS"
              value={settings.tts.voiceUri}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  tts: { ...settings.tts, voiceUri: e.target.value },
                })
              }
              className="max-w-[160px] rounded border border-white/15 bg-[#080607] px-2 py-1"
            >
              <option value="">Voz padrão (PT-BR)</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
            <select
              aria-label="Sleep timer TTS"
              value={ttsSleepMin}
              onChange={(e) => setTtsSleepMin(Number(e.target.value))}
              className="rounded border border-white/15 bg-[#080607] px-2 py-1"
            >
              <option value={0}>Sem timer</option>
              <option value={5}>Sleep 5m</option>
              <option value={15}>Sleep 15m</option>
              <option value={30}>Sleep 30m</option>
              <option value={60}>Sleep 60m</option>
            </select>
          </div>
          {ttsSentenceIdx >= 0 && (
            <span className="text-[11px] text-[#A89DA2] tabular-nums">
              Frase {ttsSentenceIdx + 1}/{sentences.length}
            </span>
          )}
        </div>
      )}

      {/* Main Content */}
      <div className="relative flex flex-1 overflow-hidden">
        <main
          ref={scrollRef}
          onScroll={() => {
            if (!currentChapter || !scrollRef.current) return;
            const el = scrollRef.current;
            const ratio =
              el.scrollHeight > el.clientHeight
                ? el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)
                : 1;
            setScrollRatio(ratio);
            const pct = Math.min(
              100,
              Math.max(1, Math.round(((chapterIndex + ratio) / Math.max(1, chapters.length)) * 100))
            );
            onSaveProgress(currentChapter.id, chapterIndex, el.scrollTop, pct);
          }}
          onMouseUp={() => {
            const sel = window.getSelection()?.toString().trim() || '';
            setSelectedSnippet(sel.length >= 2 && sel.length <= 450 ? sel : '');
          }}
          className="flex-1 overflow-y-auto px-4 py-8 sm:py-10"
          style={{ filter: filterEffects.cssFilter === 'none' ? undefined : filterEffects.cssFilter }}
        >
          <article
            lang="pt-BR"
            className={`mx-auto ${FONT_CLASS_MAP[prefs.fontFamily] || 'font-book-literata'} ${
              (prefs.columns || 1) === 2 ? 'md:columns-2 md:gap-10' : ''
            }`}
            style={{
              maxWidth: (prefs.columns || 1) === 2 ? '92ch' : `${prefs.measureCh || 64}ch`,
              fontSize: `${prefs.fontSize}px`,
              lineHeight: prefs.lineHeight,
              textAlign: prefs.align,
              hyphens: 'auto',
            }}
          >
            <h1 className={`mb-8 border-b pb-4 font-gothic-display text-2xl font-semibold ${themeStyle.headingBorder}`}>
              {currentChapter?.title}
            </h1>

            {ttsPlaying && sentences.length > 0 ? (
              <div className="space-y-3">
                {sentences.map((s, idx) => (
                  <span
                    key={idx}
                    onClick={() => setTtsSentenceIdx(idx)}
                    className={`mr-1.5 inline cursor-pointer rounded px-0.5 transition ${
                      idx === ttsSentenceIdx ? 'bg-[#E5092D]/35 text-inherit' : ''
                    }`}
                  >
                    {s}
                  </span>
                ))}
              </div>
            ) : currentChapter?.htmlContent ? (
              <div
                className="space-y-4 leading-relaxed [&_blockquote]:border-l-2 [&_blockquote]:border-[#E5092D]/60 [&_blockquote]:pl-4 [&_blockquote]:italic [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-semibold [&_p]:mb-4"
                dangerouslySetInnerHTML={{ __html: currentChapter.htmlContent }}
              />
            ) : (
              (currentChapter?.textContent || '').split(/\n{2,}/).map((para, i) => (
                <p key={i} className="mb-4">
                  {para}
                </p>
              ))
            )}

            <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-current/15 pt-6">
              <button
                type="button"
                disabled={chapterIndex <= 0}
                onClick={() => goToChapter(chapterIndex - 1)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-current/20 px-4 py-2 text-sm disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Anterior
              </button>
              {onToggleChapterCompleted && currentChapter && (
                <button
                  type="button"
                  onClick={() => onToggleChapterCompleted(currentChapter.id)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-medium ${
                    isChapterDone ? 'border-[#E5092D] bg-[#650D20] text-white' : 'border-current/20'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isChapterDone ? 'Concluído' : 'Concluir capítulo'}
                </button>
              )}
              <button
                type="button"
                disabled={chapterIndex >= chapters.length - 1}
                onClick={() => goToChapter(chapterIndex + 1)}
                className="gothic-btn-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-5 py-2 text-sm font-medium disabled:opacity-40"
              >
                Próximo <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </article>
        </main>

        <BookReaderDrawers
          drawer={drawer}
          work={work}
          chapters={chapters}
          chapterIndex={chapterIndex}
          prefs={prefs}
          searchQuery={searchQuery}
          searchMatches={searchMatches}
          bookmarks={bookmarks}
          noteInput={noteInput}
          onChangeSearch={setSearchQuery}
          onChangeNoteInput={setNoteInput}
          onGoToChapter={goToChapter}
          onAddBookmark={(ex, n) => void addBookmark(ex, n)}
          onRemoveBookmark={async (id) => {
            await dbRepo.deleteBookmark(id);
            setBookmarks((p) => p.filter((b) => b.id !== id));
            onBookmarksChanged?.();
          }}
          onUpdatePrefs={updatePrefs}
          onClose={() => setDrawer('none')}
        />
      </div>

      {filterEffects.dimOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-20 bg-black"
          style={{ opacity: filterEffects.dimOpacity }}
        />
      )}

      <BookSelectionMenu
        selectedText={selectedSnippet}
        onHighlight={(color) => void addBookmark(selectedSnippet, undefined, color)}
        onSaveVocab={async (word, meaning, lang) => {
          await dbRepo.saveVocabEntry({
            id: crypto.randomUUID(),
            word,
            meaning,
            lang,
            context: selectedSnippet,
            workId: work.id,
            workTitle: work.title,
            createdAt: Date.now(),
          });
          notify(`"${word}" salvo no Vocabulário!`);
          setSelectedSnippet('');
        }}
        onAskAi={() => setAiOpen(true)}
        onClear={() => setSelectedSnippet('')}
      />

      {filtersOpen && (
        <ReaderFilterDrawer
          filters={filters}
          hasPerWorkOverride={Boolean(work.readerConfig)}
          onChangeFilters={(next, perWorkOnly) => {
            setFilters(next);
            if (perWorkOnly) {
              onSaveWorkOverride({ ...(work.readerConfig || {}), visualFilters: next });
            } else {
              onUpdateSettings({ ...settings, visualFilters: next });
            }
          }}
          onResetWorkOverride={() => {
            onSaveWorkOverride(undefined);
            setFilters(settings.visualFilters);
          }}
          onClose={() => setFiltersOpen(false)}
        />
      )}

      <ReaderAiModal
        open={aiOpen}
        aiConfig={settings.aiConfig}
        workTitle={work.title}
        chapterTitle={currentChapter?.title || ''}
        contextExcerpt={currentChapter?.textContent || ''}
        initialSelection={selectedSnippet}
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

      {toast && (
        <div
          role="status"
          className="gothic-panel-crimson fixed bottom-16 left-1/2 z-[55] -translate-x-1/2 px-4 py-2 text-xs text-[#F5EFF1] shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
};
