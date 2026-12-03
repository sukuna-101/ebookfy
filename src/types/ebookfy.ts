export type WorkCategory =
  | 'Mangás'
  | 'Manhwas'
  | 'Manhuas'
  | 'Webtoons'
  | 'HQs'
  | 'Livros'
  | 'Documentos';

export type WorkFormat =
  | 'cbz'
  | 'cbr'
  | 'zip'
  | 'pdf'
  | 'epub'
  | 'fb2'
  | 'docx'
  | 'doc'
  | 'odt'
  | 'rtf'
  | 'txt'
  | 'images'
  | 'tar'
  | 'gzip'
  | 'rar'
  | '7z'
  | 'mobi'
  | 'azw3';

export type WorkStatus = 'not_started' | 'in_progress' | 'completed';

export type NavSection =
  | 'home'
  | 'library'
  | 'favorites'
  | 'notes'
  | 'stats'
  | 'history'
  | 'collections'
  | 'import'
  | 'storage'
  | 'backup'
  | 'customization'
  | 'security'
  | 'settings';

export type ThemePresetId =
  | 'dark-gothic'
  | 'blood-red'
  | 'pure-black'
  | 'crimson-glass'
  | 'minimal-dark'
  | 'custom';

export type HighlightColor = 'crimson' | 'amber' | 'emerald' | 'sky' | 'violet';

export type VisualFilterPreset =
  | 'none'
  | 'sepia'
  | 'paper'
  | 'night-green'
  | 'grayscale'
  | 'invert'
  | 'custom';

export interface CustomVisualFilters {
  brightness: number; // 30..150 (100 normal)
  contrast: number; // 50..160 (100 normal)
  saturate: number; // 0..180 (100 normal)
  hueRotate: number; // -180..180
  warmthOverlay: number; // 0..60 % sepia/warm tint
  dimOverlay: number; // 0..80 % independent system brightness dimmer
}

export interface VisualFilterConfig {
  preset: VisualFilterPreset;
  custom: CustomVisualFilters;
  applyPerWorkOnly?: boolean;
}

export type TouchZonePreset = 'kindle' | 'manhwa-vertical' | 'manga-rtl' | 'custom';

export type TouchZoneAction = 'prev' | 'next' | 'menu' | 'bookmark' | 'scroll_down' | 'scroll_up';

export interface TouchZoneGrid {
  preset: TouchZonePreset;
  // 3x3 grid indices 0..8
  cells: [
    TouchZoneAction,
    TouchZoneAction,
    TouchZoneAction,
    TouchZoneAction,
    TouchZoneAction,
    TouchZoneAction,
    TouchZoneAction,
    TouchZoneAction,
    TouchZoneAction,
  ];
}

export interface WorkReaderOverride {
  visualMode?: 'vertical' | 'paged';
  direction?: 'ltr' | 'rtl';
  layout?: 'single' | 'double';
  autoSplitWidePages?: boolean;
  splitCutPoint?: number; // 40..60 (%)
  splitOverlapPx?: number; // 0..40 (%)
  standaloneCoverPage?: boolean;
  fit?: 'width' | 'height' | 'original';
  panelWidth?: number;
  panelGap?: number;
  zoom?: number;
  autoScrollSpeed?: number; // 0.5..5.0
  autoTurnSeconds?: number; // 2..30
  visualFilters?: VisualFilterConfig;
  touchZones?: TouchZoneGrid;
  background?: 'black' | 'gray' | 'white' | 'sepia' | 'paper' | 'oled';
}

export interface LocalUser {
  id: string;
  username: string;
  displayName: string;
  avatarDataUrl: string | null;
  passwordHash: string;
  salt: string;
  iterations: number;
  lockEnabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Work {
  id: string;
  title: string;
  author: string;
  category: WorkCategory;
  format: WorkFormat;
  description: string;
  series?: string;
  seriesNumber?: number;
  genre?: string;
  tags?: string[];
  coverFileId: string | null;
  totalChapters: number;
  totalPages: number;
  currentChapterId: string | null;
  currentPage: number;
  scrollOffset: number;
  progress: number; // 0..100
  status: WorkStatus;
  isFavorite: boolean;
  inReadingQueue?: boolean;
  collectionIds: string[];
  completedChapterIds?: string[];
  readerConfig?: WorkReaderOverride;
  fileHash: string;
  totalBytes: number;
  originalFileName: string;
  locationLabel: string;
  lastReadAt: number | null;
  importedAt: number;
}

export interface Chapter {
  id: string;
  workId: string;
  orderIndex: number;
  volumeNumber: number | null;
  chapterNumber: number | null;
  title: string;
  pageFileIds: string[];
  textContent?: string;
  htmlContent?: string;
  pageCount: number;
}

export interface StoredFile {
  id: string;
  workId: string;
  kind: 'original' | 'page' | 'cover' | 'thumbnail' | 'cache';
  name: string;
  mimeType: string;
  size: number;
  blob: Blob;
  opfsPath?: string;
  createdAt: number;
}

export interface Collection {
  id: string;
  name: string;
  description: string;
  createdAt: number;
}

export interface Bookmark {
  id: string;
  workId: string;
  chapterId: string | null;
  page: number;
  scrollOffset: number;
  label: string;
  excerpt?: string;
  note?: string;
  color?: HighlightColor;
  createdAt: number;
}

export interface HistoryEntry {
  id: string;
  workId: string;
  workTitle: string;
  chapterTitle: string;
  progress: number;
  timestamp: number;
}

export interface VocabEntry {
  id: string;
  word: string;
  meaning: string;
  lang: 'pt' | 'en' | 'es';
  context?: string;
  workId?: string;
  workTitle?: string;
  createdAt: number;
}

export interface ReadingSession {
  id: string;
  workId: string;
  dateKey: string; // YYYY-MM-DD local
  durationSec: number;
  pagesRead: number;
  chaptersCompleted: number;
  timestamp: number;
}

export interface SavedFilter {
  id: string;
  name: string;
  tab: 'all' | 'recent' | 'continue' | WorkStatus;
  category: WorkCategory | 'all';
  tag: string;
  sortBy: 'recent' | 'title' | 'author' | 'format' | 'progress' | 'imported';
  createdAt: number;
}

export interface ManhwaReaderPrefs {
  mode: 'vertical' | 'pages' | 'horizontal';
  direction: 'ltr' | 'rtl';
  background: 'black' | 'gray' | 'white' | 'sepia' | 'paper' | 'oled';
  panelWidth: number;
  panelGap: number;
  zoom: number;
  autoScrollSpeed?: number;
  preloadCount?: number;
}

export interface MangaReaderPrefs {
  direction: 'rtl' | 'ltr';
  layout: 'single' | 'double';
  fit: 'width' | 'height' | 'original';
  zoom: number;
  autoSplitWidePages?: boolean;
  splitCutPoint?: number;
  splitOverlapPx?: number;
  standaloneCoverPage?: boolean;
  autoTurnSeconds?: number;
}

export type BookFontFamily =
  | 'literata'
  | 'merriweather'
  | 'lxgw'
  | 'serif'
  | 'sans'
  | 'mono';

export interface BookReaderPrefs {
  theme: 'dark' | 'light' | 'sepia' | 'paper' | 'oled';
  fontFamily: BookFontFamily;
  fontSize: number; // 12..36
  lineHeight: number; // 1.0..2.0
  marginX: number;
  measureCh?: number; // 40..80 ch
  columns?: 1 | 2;
  align: 'left' | 'justify';
}

export interface PdfReaderPrefs {
  viewMode: 'single' | 'continuous';
  fit: 'width' | 'page' | 'custom';
  zoom: number;
  manualRotation: 0 | 90 | 180 | 270;
}

export interface TtsConfig {
  rate: number; // 0.6..2.5
  voiceUri: string;
  defaultSleepMin: number; // 0, 5, 15, 30, 60
}

export type AiProvider = 'openai' | 'anthropic' | 'gemini' | 'ollama';

export interface ByokAiConfig {
  enabled: boolean; // ALWAYS false by default — zero network calls unless user opts in
  provider: AiProvider;
  endpoint: string;
  model: string;
  apiKey: string;
}

export interface ReadingGoalsConfig {
  dailyMinutesTarget: number;
  weeklyPagesTarget: number;
  monthlyChaptersTarget: number;
}

export interface SyncConfig {
  enabled: boolean; // ALWAYS false by default — strictly opt-in
  provider: 'webdav' | 'manual';
  webdavUrl: string;
  username: string;
  passphrase: string;
  lastSyncedAt: number | null;
}

export interface CustomizationConfig {
  presetId: ThemePresetId;
  bgPrimary: string;
  bgSecondary: string;
  accentColor: string;
  burgundyColor: string;
  textColor: string;
  mutedColor: string;
  borderRadius: number;
  panelOpacity: number;
  spacingScale: 'compact' | 'comfortable' | 'spacious';
  fontDisplay: 'Cinzel' | 'Cormorant Garamond' | 'Plus Jakarta Sans';
  animationsEnabled: boolean;
  wallpaperDataUrl: string | null;
}

export interface StorageSettings {
  cacheLimitMb: number;
  reservedTargetMb: number;
  maxImportEntryMb: number;
  maxZipExpansionRatio: number;
}

export interface AppSettings {
  id: 'app-settings';
  language: 'pt-BR';
  customization: CustomizationConfig;
  storage: StorageSettings;
  manhwaPrefs: ManhwaReaderPrefs;
  mangaPrefs: MangaReaderPrefs;
  bookPrefs: BookReaderPrefs;
  pdfPrefs: PdfReaderPrefs;
  visualFilters: VisualFilterConfig;
  touchZones: TouchZoneGrid;
  tts: TtsConfig;
  aiConfig: ByokAiConfig;
  goals: ReadingGoalsConfig;
  sync: SyncConfig;
  hasSeenReaderOnboarding: boolean;
  localPerfMetricsEnabled: boolean;
  sessionLockTimeoutMin: number;
  confirmBeforeDelete: boolean;
}

export interface DuplicateCandidateInfo {
  existingWork: Work;
  fileName: string;
  resolve: (action: 'replace' | 'skip') => void;
}

export interface ImportJob {
  id: string;
  fileName: string;
  format: string;
  totalBytes: number;
  processedFiles: number;
  totalFilesEstimate: number;
  progress: number;
  stage: string;
  status: 'queued' | 'running' | 'needs_review' | 'completed' | 'cancelled' | 'error';
  errorMessage?: string;
  workId?: string;
  duplicateOfTitle?: string;
}

export interface PendingChapterReview {
  jobId: string;
  title: string;
  category: WorkCategory;
  format: WorkFormat;
  chapters: Array<{
    id: string;
    title: string;
    volumeNumber: number | null;
    chapterNumber: number | null;
    fileCount: number;
    fileNames: string[];
  }>;
  reason: string;
}

export const WORK_CATEGORIES: WorkCategory[] = [
  'Mangás',
  'Manhwas',
  'Manhuas',
  'Webtoons',
  'HQs',
  'Livros',
  'Documentos',
];
