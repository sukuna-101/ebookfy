import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { dbRepo } from '../../db/ebookfyDb';
import type { AppSettings, Chapter, Work, WorkReaderOverride } from '../../types/ebookfy';
import { getLocalDateKey } from '../../utils/exportNotes';
import { toggleChapterCompletionList } from '../../utils/libraryStats';
import { localMetrics } from '../../utils/localMetrics';
import { BookReader } from './BookReader';
import { UnifiedVisualReader } from './UnifiedVisualReader';

const LazyPdfReader = React.lazy(() => import('./PdfReader'));

class ReaderErrorBoundary extends React.Component<
  { children: React.ReactNode; onClose: () => void },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode; onClose: () => void }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080607] p-6 text-center text-[#F5EFF1]">
          <h2 className="font-gothic-display text-xl font-semibold text-[#FF173D]">
            Falha ao renderizar leitor
          </h2>
          <p className="mt-2 max-w-md text-xs text-[#A89DA2]">{this.state.message}</p>
          <button
            type="button"
            onClick={this.props.onClose}
            className="gothic-btn-primary mt-5 rounded-lg px-5 py-2 text-xs font-medium"
          >
            Voltar à biblioteca
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

interface UniversalReaderModalProps {
  work: Work;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onWorkUpdated: (updated: Work) => void;
  onBookmarksChanged?: () => void;
  onSessionRecorded?: () => void;
  onClose: () => void;
}

export const UniversalReaderModal: React.FC<UniversalReaderModalProps> = ({
  work,
  settings,
  onUpdateSettings,
  onWorkUpdated,
  onBookmarksChanged,
  onSessionRecorded,
  onClose,
}) => {
  const [chapters, setChapters] = useState<Chapter[] | null>(null);
  const [liveWork, setLiveWork] = useState<Work>(work);
  const mountTsRef = useRef<number>(performance.now());
  const sessionStartMsRef = useRef<number>(Date.now());
  const pagesTouchedRef = useRef<number>(0);
  const chaptersCompletedRef = useRef<number>(0);

  useEffect(() => {
    setLiveWork(work);
  }, [work]);

  useEffect(() => {
    mountTsRef.current = performance.now();
    sessionStartMsRef.current = Date.now();
    pagesTouchedRef.current = 0;
    chaptersCompletedRef.current = 0;

    dbRepo.getChaptersForWork(work.id).then((loaded) => {
      setChapters(loaded);
      localMetrics.record(
        'ttfp_reader',
        performance.now() - mountTsRef.current,
        `${work.format}:${work.title}`,
        settings.localPerfMetricsEnabled
      );
    });
  }, [settings.localPerfMetricsEnabled, work.format, work.id, work.title]);

  const flushReadingSession = useCallback(async () => {
    const durationSec = Math.round((Date.now() - sessionStartMsRef.current) / 1000);
    if (durationSec < 3 && pagesTouchedRef.current === 0) return;
    await dbRepo.addReadingSession({
      id: crypto.randomUUID(),
      workId: work.id,
      dateKey: getLocalDateKey(),
      durationSec: Math.max(5, durationSec),
      pagesRead: Math.max(1, pagesTouchedRef.current),
      chaptersCompleted: chaptersCompletedRef.current,
      timestamp: Date.now(),
    });
    onSessionRecorded?.();
  }, [onSessionRecorded, work.id]);

  const handleClose = useCallback(() => {
    void flushReadingSession().finally(onClose);
  }, [flushReadingSession, onClose]);

  const handleSaveProgress = useCallback(
    async (chapterId: string, page: number, scrollOffset: number, progressPct: number) => {
      pagesTouchedRef.current += 1;
      const updated: Work = {
        ...liveWork,
        currentChapterId: chapterId,
        currentPage: page,
        scrollOffset,
        progress: progressPct,
        status: progressPct >= 99 ? 'completed' : 'in_progress',
        lastReadAt: Date.now(),
      };
      setLiveWork(updated);
      await dbRepo.saveWork(updated);
      onWorkUpdated(updated);

      const chapterObj = chapters?.find((c) => c.id === chapterId);
      await dbRepo.addHistoryEntry({
        id: `${updated.id}-${chapterId}`,
        workId: updated.id,
        workTitle: updated.title,
        chapterTitle: chapterObj?.title || 'Leitura',
        progress: progressPct,
        timestamp: Date.now(),
      });
    },
    [chapters, liveWork, onWorkUpdated]
  );

  const handleSaveWorkOverride = useCallback(
    async (override: WorkReaderOverride | undefined) => {
      const updated: Work = { ...liveWork, readerConfig: override };
      setLiveWork(updated);
      await dbRepo.saveWork(updated);
      onWorkUpdated(updated);
    },
    [liveWork, onWorkUpdated]
  );

  const handleToggleChapterCompleted = useCallback(
    async (chapterId: string) => {
      const nextCompleted = toggleChapterCompletionList(liveWork.completedChapterIds, chapterId);
      if (nextCompleted.length > (liveWork.completedChapterIds?.length || 0)) {
        chaptersCompletedRef.current += 1;
      }
      const updated: Work = { ...liveWork, completedChapterIds: nextCompleted };
      setLiveWork(updated);
      await dbRepo.saveWork(updated);
      onWorkUpdated(updated);
    },
    [liveWork, onWorkUpdated]
  );

  if (chapters === null) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#080607] p-6 text-sm text-[#A89DA2]">
        <div className="gothic-skeleton h-6 w-48 rounded-lg" />
        <div className="gothic-skeleton h-4 w-32 rounded-lg" />
        <span>Preparando leitor universal...</span>
      </div>
    );
  }

  if (chapters.length === 0) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#080607] p-6 text-center text-[#F5EFF1]">
        <p className="text-base font-medium">Nenhum capítulo legível encontrado nesta obra.</p>
        <button type="button" onClick={handleClose} className="gothic-btn-primary rounded-lg px-5 py-2 text-sm">
          Voltar
        </button>
      </div>
    );
  }

  return (
    <ReaderErrorBoundary onClose={handleClose}>
      {work.format === 'pdf' ? (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080607] text-sm text-[#A89DA2]">
              Carregando motor PDF sob demanda...
            </div>
          }
        >
          <LazyPdfReader
            work={liveWork}
            chapters={chapters}
            settings={settings}
            onUpdateSettings={onUpdateSettings}
            onSaveProgress={handleSaveProgress}
            onBookmarksChanged={onBookmarksChanged}
            onClose={handleClose}
          />
        </Suspense>
      ) : ['epub', 'fb2', 'docx', 'odt', 'rtf', 'txt', 'mobi', 'azw3'].includes(work.format) ? (
        <BookReader
          work={liveWork}
          chapters={chapters}
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          onSaveWorkOverride={handleSaveWorkOverride}
          onSaveProgress={handleSaveProgress}
          onToggleChapterCompleted={handleToggleChapterCompleted}
          onBookmarksChanged={onBookmarksChanged}
          onClose={handleClose}
        />
      ) : (
        <UnifiedVisualReader
          work={liveWork}
          chapters={chapters}
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          onSaveWorkOverride={handleSaveWorkOverride}
          onSaveProgress={handleSaveProgress}
          onToggleChapterCompleted={handleToggleChapterCompleted}
          onBookmarksChanged={onBookmarksChanged}
          onClose={handleClose}
        />
      )}
    </ReaderErrorBoundary>
  );
};
