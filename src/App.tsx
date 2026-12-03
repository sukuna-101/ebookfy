import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AuthModal, LockScreen } from './components/auth/AuthModals';
import { RightPanel } from './components/layout/RightPanel';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { OfflineIndicator } from './components/pwa/PWAControls';
import { UniversalReaderModal } from './components/readers/UniversalReaderModal';
import { CollectionsView, HistoryView } from './components/views/CollectionsHistoryViews';
import {
  CustomizationView,
  SecurityView,
} from './components/views/CustomizationSecuritySettingsViews';
import { HomeView } from './components/views/HomeView';
import { ImportView } from './components/views/ImportView';
import { LibraryView } from './components/views/LibraryView';
import { NotesView } from './components/views/NotesView';
import { SettingsView } from './components/views/SettingsView';
import { StatsView } from './components/views/StatsView';
import { BackupView, StorageView } from './components/views/StorageBackupViews';
import { DEFAULT_SETTINGS, THEME_PRESETS, dbRepo } from './db/ebookfyDb';
import { authService } from './services/authService';
import {
  discardStagedReview,
  finalizeStagedReview,
  importFolderFiles,
  importSingleFile,
} from './services/importerService';
import type {
  AppSettings,
  Bookmark,
  Collection,
  DuplicateCandidateInfo,
  HistoryEntry,
  ImportJob,
  LocalUser,
  NavSection,
  PendingChapterReview,
  ReadingSession,
  SavedFilter,
  ThemePresetId,
  VocabEntry,
  Work,
  WorkCategory,
} from './types/ebookfy';

export class GlobalErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#080607] p-6 text-center text-[#F5EFF1]">
          <h1 className="font-gothic-display text-2xl font-semibold text-[#FF173D]">
            Ebookfy — Recuperação de Erro
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#A89DA2]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="gothic-btn-primary mt-5 rounded-lg px-5 py-2.5 text-sm font-medium"
          >
            Recarregar aplicativo
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ebookfy_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

  const [works, setWorks] = useState<Work[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [vocab, setVocab] = useState<VocabEntry[]>([]);
  const [readingSessions, setReadingSessions] = useState<ReadingSession[]>([]);
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const [activeUser, setActiveUser] = useState<LocalUser | null>(null);
  const [allUsers, setAllUsers] = useState<LocalUser[]>([]);
  const [authModalMode, setAuthModalMode] = useState<'none' | 'auth' | 'edit'>('none');
  const [isLocked, setIsLocked] = useState(false);

  const [selectedWork, setSelectedWork] = useState<Work | null>(null);
  const [readingWork, setReadingWork] = useState<Work | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [showFilterBar, setShowFilterBar] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<WorkCategory | 'all'>('all');

  const [importJobs, setImportJobs] = useState<ImportJob[]>([]);
  const [pendingReview, setPendingReview] = useState<PendingChapterReview | null>(null);
  const [duplicateCandidate, setDuplicateCandidate] = useState<DuplicateCandidateInfo | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3200);
  }, []);

  const loadAllData = useCallback(async () => {
    try {
      const [
        loadedWorks,
        loadedCols,
        loadedBookmarks,
        loadedVocab,
        loadedSessions,
        loadedFilters,
        loadedHistory,
        loadedSettings,
        loadedUsers,
        current,
      ] = await Promise.all([
        dbRepo.getWorks(),
        dbRepo.getCollections(),
        dbRepo.getAllBookmarks(),
        dbRepo.getVocab(),
        dbRepo.getReadingSessions(),
        dbRepo.getSavedFilters(),
        dbRepo.getHistory(),
        dbRepo.getSettings(),
        dbRepo.getUsers(),
        authService.getActiveUser(),
      ]);

      setWorks(loadedWorks);
      setCollections(loadedCols);
      setBookmarks(loadedBookmarks);
      setVocab(loadedVocab);
      setReadingSessions(loadedSessions);
      setSavedFilters(loadedFilters);
      setHistory(loadedHistory);
      setSettings(loadedSettings);
      setAllUsers(loadedUsers);
      setActiveUser(current);
      if (current?.lockEnabled && authService.isSessionLocked()) {
        setIsLocked(true);
      } else if (current?.lockEnabled) {
        authService.setSessionLocked(true);
        setIsLocked(true);
      }
    } finally {
      setReady(true);
    }
  }, []);

  const refreshBookmarks = useCallback(async () => setBookmarks(await dbRepo.getAllBookmarks()), []);
  const refreshVocab = useCallback(async () => setVocab(await dbRepo.getVocab()), []);
  const refreshSessions = useCallback(async () => setReadingSessions(await dbRepo.getReadingSessions()), []);
  const refreshSavedFilters = useCallback(async () => setSavedFilters(await dbRepo.getSavedFilters()), []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (readingWork) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarCollapsed((prev) => {
          const next = !prev;
          try {
            localStorage.setItem('ebookfy_sidebar_collapsed', next ? '1' : '0');
          } catch {
            // ignore
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [readingWork]);

  useEffect(() => {
    const c = settings.customization;
    const root = document.documentElement;
    root.style.setProperty('--eb-bg', c.bgPrimary);
    root.style.setProperty('--eb-surface', c.bgSecondary);
    root.style.setProperty('--eb-accent', c.accentColor);
    root.style.setProperty('--eb-burgundy', c.burgundyColor);
    root.style.setProperty('--eb-text', c.textColor);
    root.style.setProperty('--eb-text-muted', c.mutedColor);
    root.style.setProperty('--eb-radius', `${c.borderRadius}px`);
    root.style.setProperty('--eb-font-display', `'${c.fontDisplay}', Georgia, serif`);
  }, [settings.customization]);

  const handleUpdateSettings = useCallback(async (next: AppSettings) => {
    setSettings(next);
    await dbRepo.saveSettings(next);
  }, []);

  const handleCycleThemePreset = useCallback(() => {
    const keys: Array<Exclude<ThemePresetId, 'custom'>> = [
      'dark-gothic',
      'blood-red',
      'pure-black',
      'crimson-glass',
      'minimal-dark',
    ];
    const idx = keys.indexOf(
      settings.customization.presetId === 'custom' ? 'dark-gothic' : settings.customization.presetId
    );
    const nextId = keys[(idx + 1) % keys.length];
    void handleUpdateSettings({
      ...settings,
      customization: {
        ...THEME_PRESETS[nextId].config,
        wallpaperDataUrl: settings.customization.wallpaperDataUrl,
      },
    });
    showToast(`Tema alterado para ${THEME_PRESETS[nextId].name}`);
  }, [handleUpdateSettings, settings, showToast]);

  const upsertImportJob = useCallback((job: ImportJob) => {
    setImportJobs((prev) => {
      const idx = prev.findIndex((j) => j.id === job.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = job;
        return copy;
      }
      return [job, ...prev];
    });
  }, []);

  const resolveDuplicatePrompt = useCallback(
    (existingWork: Work, fileName: string) =>
      new Promise<'replace' | 'skip'>((resolve) => {
        setDuplicateCandidate({
          existingWork,
          fileName,
          resolve: (action) => {
            setDuplicateCandidate(null);
            resolve(action);
          },
        });
      }),
    []
  );

  const handleImportFiles = useCallback(
    async (files: FileList | File[], categoryHint?: WorkCategory) => {
      for (const file of Array.from(files)) {
        const controller = new AbortController();
        await importSingleFile(
          file,
          {
            signal: controller.signal,
            onJobUpdate: (job) => {
              abortControllersRef.current.set(job.id, controller);
              upsertImportJob(job);
            },
            onNeedsReview: (review) => setPendingReview(review),
            onResolveDuplicate: resolveDuplicatePrompt,
            onWorkReplaced: (replacedId) => {
              setWorks((prev) => prev.filter((w) => w.id !== replacedId));
            },
            onWorkImported: (work) => {
              setWorks((prev) => [work, ...prev]);
              setSelectedWork(work);
              showToast(`"${work.title}" adicionado à biblioteca.`);
            },
          },
          categoryHint
        );
      }
    },
    [resolveDuplicatePrompt, showToast, upsertImportJob]
  );

  const handleImportFolder = useCallback(
    async (
      files: Array<{ file: File; relativePath: string }>,
      folderName: string,
      categoryHint?: WorkCategory
    ) => {
      const controller = new AbortController();
      await importFolderFiles(
        files,
        folderName,
        {
          signal: controller.signal,
          onJobUpdate: (job) => {
            abortControllersRef.current.set(job.id, controller);
            upsertImportJob(job);
          },
          onNeedsReview: (review) => setPendingReview(review),
          onWorkImported: (work) => {
            setWorks((prev) => [work, ...prev]);
            setSelectedWork(work);
            showToast(`Pasta "${work.title}" importada com sucesso.`);
          },
        },
        categoryHint
      );
    },
    [showToast, upsertImportJob]
  );

  const handleWorkUpdated = useCallback((updated: Work) => {
    setWorks((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
    setSelectedWork((prev) => (prev?.id === updated.id ? updated : prev));
    dbRepo.getHistory().then(setHistory);
  }, []);

  if (!ready) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#080607] text-sm text-[#A89DA2]">
        <div className="gothic-skeleton h-6 w-40 rounded-lg" />
        <span>Carregando Ebookfy...</span>
      </div>
    );
  }

  if (isLocked && activeUser) {
    return <LockScreen user={activeUser} onUnlocked={() => setIsLocked(false)} />;
  }

  const customStyle: React.CSSProperties = {
    backgroundColor: settings.customization.bgPrimary,
    color: settings.customization.textColor,
    backgroundImage: settings.customization.wallpaperDataUrl
      ? `linear-gradient(rgba(8,6,7,0.82), rgba(8,6,7,0.9)), url(${settings.customization.wallpaperDataUrl})`
      : undefined,
    backgroundSize: 'cover',
    backgroundAttachment: 'fixed',
  };

  return (
    <GlobalErrorBoundary>
      <div className="flex min-h-screen w-full overflow-x-hidden pb-20 md:pb-0" style={customStyle}>
        <Sidebar
          activeSection={activeSection}
          onSelectSection={(sec) => {
            setActiveSection(sec);
            if (sec === 'library') setCategoryFilter('all');
          }}
          activeUser={activeUser}
          onOpenAuth={() => setAuthModalMode('auth')}
          onEditProfile={() => setAuthModalMode('edit')}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          collapsed={sidebarCollapsed}
          onToggleCollapsed={() =>
            setSidebarCollapsed((prev) => {
              const next = !prev;
              try {
                localStorage.setItem('ebookfy_sidebar_collapsed', next ? '1' : '0');
              } catch {
                // ignore
              }
              return next;
            })
          }
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            searchQuery={searchQuery}
            onSearchChange={(q) => {
              setSearchQuery(q);
              if (q.trim() && activeSection === 'home') setActiveSection('library');
            }}
            searchInputRef={searchInputRef}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onNavigate={setActiveSection}
            onToggleFilterBar={() => {
              setShowFilterBar((v) => !v);
              if (activeSection === 'home') setActiveSection('library');
            }}
            onCycleThemePreset={handleCycleThemePreset}
          />

          <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 px-3.5 py-5 sm:px-5 lg:px-6 xl:flex-row">
            <main className="min-w-0 flex-1">
              {activeSection === 'home' && (
                <HomeView
                  works={works}
                  collections={collections}
                  onNavigate={setActiveSection}
                  onSelectCategory={(cat) => { setCategoryFilter(cat); setActiveSection('library'); }}
                  onSelectWork={setSelectedWork}
                  onOpenReader={setReadingWork}
                />
              )}
              {activeSection === 'library' && (
                <LibraryView
                  title="Biblioteca"
                  works={works}
                  collections={collections}
                  savedFilters={savedFilters}
                  initialCategoryFilter={categoryFilter}
                  searchQuery={searchQuery}
                  showFilterBar={showFilterBar}
                  confirmBeforeDelete={settings.confirmBeforeDelete}
                  onSelectWork={setSelectedWork}
                  onOpenReader={setReadingWork}
                  onWorkUpdated={handleWorkUpdated}
                  onWorksDeleted={(ids) => {
                    setWorks((prev) => prev.filter((w) => !ids.includes(w.id)));
                    if (selectedWork && ids.includes(selectedWork.id)) setSelectedWork(null);
                    showToast(`${ids.length} obra(s) removida(s).`);
                  }}
                  onSavedFiltersChanged={() => void refreshSavedFilters()}
                  onNavigateImport={() => setActiveSection('import')}
                />
              )}
              {activeSection === 'favorites' && (
                <LibraryView
                  title="Favoritos"
                  works={works}
                  collections={collections}
                  savedFilters={savedFilters}
                  initialCategoryFilter="all"
                  favoritesOnly
                  searchQuery={searchQuery}
                  showFilterBar={showFilterBar}
                  confirmBeforeDelete={settings.confirmBeforeDelete}
                  onSelectWork={setSelectedWork}
                  onOpenReader={setReadingWork}
                  onWorkUpdated={handleWorkUpdated}
                  onWorksDeleted={(ids) => {
                    setWorks((prev) => prev.filter((w) => !ids.includes(w.id)));
                    if (selectedWork && ids.includes(selectedWork.id)) setSelectedWork(null);
                  }}
                  onSavedFiltersChanged={() => void refreshSavedFilters()}
                  onNavigateImport={() => setActiveSection('import')}
                />
              )}
              {activeSection === 'notes' && (
                <NotesView
                  works={works}
                  bookmarks={bookmarks}
                  vocab={vocab}
                  onBookmarksChanged={refreshBookmarks}
                  onVocabChanged={refreshVocab}
                  onOpenReader={setReadingWork}
                  onNotify={showToast}
                />
              )}
              {activeSection === 'stats' && (
                <StatsView
                  works={works}
                  bookmarks={bookmarks}
                  history={history}
                  sessions={readingSessions}
                  goals={settings.goals}
                  onNavigateImport={() => setActiveSection('import')}
                />
              )}
              {activeSection === 'history' && (
                <HistoryView
                  history={history}
                  works={works}
                  onClearHistory={async () => { await dbRepo.clearHistory(); setHistory([]); showToast('Histórico limpo.'); }}
                  onOpenReader={setReadingWork}
                />
              )}
              {activeSection === 'collections' && (
                <CollectionsView collections={collections} works={works} onCollectionsChanged={loadAllData} onOpenReader={setReadingWork} />
              )}
              {activeSection === 'import' && (
                <ImportView
                  jobs={importJobs}
                  pendingReview={pendingReview}
                  duplicateCandidate={duplicateCandidate}
                  onImportFiles={handleImportFiles}
                  onImportFolder={handleImportFolder}
                  onCancelJob={(jobId) => abortControllersRef.current.get(jobId)?.abort()}
                  onConfirmReview={async (review, title, category) => {
                    setPendingReview(null);
                    const controller = new AbortController();
                    await finalizeStagedReview(review.jobId, review.chapters, title, category, {
                      signal: controller.signal,
                      onJobUpdate: upsertImportJob,
                      onNeedsReview: () => undefined,
                      onWorkImported: (work) => {
                        setWorks((prev) => [work, ...prev]);
                        setSelectedWork(work);
                        showToast(`"${work.title}" importado.`);
                      },
                    });
                  }}
                  onDiscardReview={(jobId) => {
                    discardStagedReview(jobId);
                    setPendingReview(null);
                    setImportJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, status: 'cancelled', stage: 'Revisão cancelada' } : j)));
                  }}
                />
              )}
              {activeSection === 'storage' && <StorageView works={works} settings={settings} onUpdateSettings={handleUpdateSettings} onWorksChanged={loadAllData} />}
              {activeSection === 'backup' && <BackupView works={works} onRestored={loadAllData} />}
              {activeSection === 'customization' && <CustomizationView settings={settings} onUpdateSettings={handleUpdateSettings} />}
              {activeSection === 'security' && (
                <SecurityView
                  activeUser={activeUser}
                  settings={settings}
                  onUpdateSettings={handleUpdateSettings}
                  onUserUpdated={(u) => setActiveUser(u)}
                  onOpenAuth={() => setAuthModalMode('auth')}
                  onLockNow={() => { authService.setSessionLocked(true); setIsLocked(true); }}
                />
              )}
              {activeSection === 'settings' && (
                <SettingsView settings={settings} onUpdateSettings={handleUpdateSettings} onSynced={loadAllData} />
              )}
            </main>

            <RightPanel
              selectedWork={selectedWork}
              customization={settings.customization}
              onNavigate={setActiveSection}
              onOpenReader={setReadingWork}
              onToggleFavorite={async (w) => {
                const updated = { ...w, isFavorite: !w.isFavorite };
                await dbRepo.saveWork(updated);
                handleWorkUpdated(updated);
                showToast(updated.isFavorite ? `"${w.title}" favoritado.` : `"${w.title}" removido dos favoritos.`);
              }}
              onToggleQueue={async (w) => {
                const updated = { ...w, inReadingQueue: !w.inReadingQueue };
                await dbRepo.saveWork(updated);
                handleWorkUpdated(updated);
                showToast(updated.inReadingQueue ? `"${w.title}" adicionado à fila Próximos.` : `Removido da fila.`);
              }}
            />
          </div>
        </div>

        {readingWork && (
          <UniversalReaderModal
            work={readingWork}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onWorkUpdated={handleWorkUpdated}
            onBookmarksChanged={refreshBookmarks}
            onSessionRecorded={refreshSessions}
            onClose={() => {
              setReadingWork(null);
              dbRepo.getHistory().then(setHistory);
              void refreshBookmarks();
              void refreshVocab();
            }}
          />
        )}

        {authModalMode !== 'none' && (
          <AuthModal
            mode={authModalMode}
            activeUser={activeUser}
            existingUsers={allUsers}
            onClose={() => setAuthModalMode('none')}
            onAuthSuccess={async (user) => {
              setActiveUser(user);
              setAllUsers(await dbRepo.getUsers());
              setAuthModalMode('none');
              showToast(user ? `Perfil @${user.username} ativo.` : 'Perfil local removido.');
            }}
          />
        )}

        {toastMessage && (
          <div role="status" aria-live="polite" className="gothic-panel-crimson fixed bottom-20 left-1/2 z-50 -translate-x-1/2 px-4 py-2 text-xs font-medium text-[#F5EFF1] shadow-2xl md:bottom-6">
            {toastMessage}
          </div>
        )}

        <OfflineIndicator />
      </div>
    </GlobalErrorBoundary>
  );
}
