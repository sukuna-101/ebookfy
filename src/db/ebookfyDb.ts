import type {
  AppSettings,
  Bookmark,
  Chapter,
  Collection,
  CustomizationConfig,
  HistoryEntry,
  LocalUser,
  ReadingSession,
  SavedFilter,
  StoredFile,
  ThemePresetId,
  TouchZoneGrid,
  VocabEntry,
  Work,
} from '../types/ebookfy';

const DB_NAME = 'EbookfyDB';
const DB_VERSION = 2;

export const DEFAULT_TOUCH_ZONES: TouchZoneGrid = {
  preset: 'kindle',
  cells: ['prev', 'menu', 'next', 'prev', 'menu', 'next', 'prev', 'menu', 'next'],
};

export const THEME_PRESETS: Record<
  Exclude<ThemePresetId, 'custom'>,
  { name: string; description: string; config: CustomizationConfig }
> = {
  'dark-gothic': {
    name: 'Dark Gothic',
    description: 'Obsidiana profunda, bordô medieval e carmesim intenso.',
    config: {
      presetId: 'dark-gothic',
      bgPrimary: '#080607',
      bgSecondary: '#100B0E',
      accentColor: '#E5092D',
      burgundyColor: '#390D18',
      textColor: '#F5EFF1',
      mutedColor: '#A89DA2',
      borderRadius: 12,
      panelOpacity: 96,
      spacingScale: 'comfortable',
      fontDisplay: 'Cinzel',
      animationsEnabled: true,
      wallpaperDataUrl: null,
    },
  },
  'blood-red': {
    name: 'Blood Red',
    description: 'Atmosfera dramática com realces rubi e contraste acentuado.',
    config: {
      presetId: 'blood-red',
      bgPrimary: '#0A0406',
      bgSecondary: '#17080D',
      accentColor: '#FF173D',
      burgundyColor: '#650D20',
      textColor: '#F5EFF1',
      mutedColor: '#B8A6AD',
      borderRadius: 10,
      panelOpacity: 94,
      spacingScale: 'comfortable',
      fontDisplay: 'Cormorant Garamond',
      animationsEnabled: true,
      wallpaperDataUrl: null,
    },
  },
  'pure-black': {
    name: 'Pure Black',
    description: 'Preto absoluto AMOLED para máxima imersão e economia de energia.',
    config: {
      presetId: 'pure-black',
      bgPrimary: '#000000',
      bgSecondary: '#080607',
      accentColor: '#E5092D',
      burgundyColor: '#2B0811',
      textColor: '#F5EFF1',
      mutedColor: '#9E9398',
      borderRadius: 8,
      panelOpacity: 100,
      spacingScale: 'compact',
      fontDisplay: 'Cinzel',
      animationsEnabled: true,
      wallpaperDataUrl: null,
    },
  },
  'crimson-glass': {
    name: 'Crimson Glass',
    description: 'Superfícies translúcidas em vinho escuro e bordas acetinadas.',
    config: {
      presetId: 'crimson-glass',
      bgPrimary: '#090608',
      bgSecondary: '#160D12',
      accentColor: '#E5092D',
      burgundyColor: '#4A101E',
      textColor: '#F5EFF1',
      mutedColor: '#B4A7AD',
      borderRadius: 16,
      panelOpacity: 82,
      spacingScale: 'spacious',
      fontDisplay: 'Cormorant Garamond',
      animationsEnabled: true,
      wallpaperDataUrl: null,
    },
  },
  'minimal-dark': {
    name: 'Minimal Dark',
    description: 'Leitura limpa com foco tipográfico e ornamentos sutis.',
    config: {
      presetId: 'minimal-dark',
      bgPrimary: '#0D0B0C',
      bgSecondary: '#151113',
      accentColor: '#C91432',
      burgundyColor: '#390D18',
      textColor: '#F5EFF1',
      mutedColor: '#A89DA2',
      borderRadius: 10,
      panelOpacity: 98,
      spacingScale: 'comfortable',
      fontDisplay: 'Plus Jakarta Sans',
      animationsEnabled: true,
      wallpaperDataUrl: null,
    },
  },
};

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app-settings',
  language: 'pt-BR',
  customization: THEME_PRESETS['dark-gothic'].config,
  storage: {
    cacheLimitMb: 512,
    reservedTargetMb: 2048,
    maxImportEntryMb: 1024,
    maxZipExpansionRatio: 250,
  },
  manhwaPrefs: {
    mode: 'vertical',
    direction: 'ltr',
    background: 'black',
    panelWidth: 800,
    panelGap: 0,
    zoom: 100,
    autoScrollSpeed: 1.5,
    preloadCount: 5,
  },
  mangaPrefs: {
    direction: 'rtl',
    layout: 'single',
    fit: 'height',
    zoom: 100,
    autoSplitWidePages: true,
    splitCutPoint: 50,
    splitOverlapPx: 0,
    standaloneCoverPage: true,
    autoTurnSeconds: 6,
  },
  bookPrefs: {
    theme: 'dark',
    fontFamily: 'literata',
    fontSize: 19,
    lineHeight: 1.7,
    marginX: 32,
    measureCh: 64,
    columns: 1,
    align: 'justify',
  },
  pdfPrefs: {
    viewMode: 'single',
    fit: 'width',
    zoom: 100,
    manualRotation: 0,
  },
  visualFilters: {
    preset: 'none',
    custom: {
      brightness: 100,
      contrast: 100,
      saturate: 100,
      hueRotate: 0,
      warmthOverlay: 0,
      dimOverlay: 0,
    },
    applyPerWorkOnly: false,
  },
  touchZones: DEFAULT_TOUCH_ZONES,
  tts: {
    rate: 1.0,
    voiceUri: '',
    defaultSleepMin: 0,
  },
  aiConfig: {
    enabled: false,
    provider: 'openai',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
    apiKey: '',
  },
  goals: {
    dailyMinutesTarget: 20,
    weeklyPagesTarget: 150,
    monthlyChaptersTarget: 25,
  },
  sync: {
    enabled: false,
    provider: 'manual',
    webdavUrl: '',
    username: '',
    passphrase: '',
    lastSyncedAt: null,
  },
  hasSeenReaderOnboarding: false,
  localPerfMetricsEnabled: true,
  sessionLockTimeoutMin: 0,
  confirmBeforeDelete: true,
};

let dbPromise: Promise<IDBDatabase> | null = null;

export function openEbookfyDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('users')) {
        const users = db.createObjectStore('users', { keyPath: 'id' });
        users.createIndex('username', 'username', { unique: true });
      }
      if (!db.objectStoreNames.contains('works')) {
        const works = db.createObjectStore('works', { keyPath: 'id' });
        works.createIndex('category', 'category', { unique: false });
        works.createIndex('fileHash', 'fileHash', { unique: false });
      }
      if (!db.objectStoreNames.contains('chapters')) {
        const chapters = db.createObjectStore('chapters', { keyPath: 'id' });
        chapters.createIndex('workId', 'workId', { unique: false });
      }
      if (!db.objectStoreNames.contains('files')) {
        const files = db.createObjectStore('files', { keyPath: 'id' });
        files.createIndex('workId', 'workId', { unique: false });
        files.createIndex('kind', 'kind', { unique: false });
      }
      if (!db.objectStoreNames.contains('collections')) {
        db.createObjectStore('collections', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('bookmarks')) {
        const bookmarks = db.createObjectStore('bookmarks', { keyPath: 'id' });
        bookmarks.createIndex('workId', 'workId', { unique: false });
      }
      if (!db.objectStoreNames.contains('history')) {
        const history = db.createObjectStore('history', { keyPath: 'id' });
        history.createIndex('timestamp', 'timestamp', { unique: false });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('vocab')) {
        const vocab = db.createObjectStore('vocab', { keyPath: 'id' });
        vocab.createIndex('word', 'word', { unique: false });
      }
      if (!db.objectStoreNames.contains('readingSessions')) {
        const sessions = db.createObjectStore('readingSessions', { keyPath: 'id' });
        sessions.createIndex('dateKey', 'dateKey', { unique: false });
      }
      if (!db.objectStoreNames.contains('savedFilters')) {
        db.createObjectStore('savedFilters', { keyPath: 'id' });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Falha ao abrir banco de dados local.'));
  });

  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transação abortada.'));
  });
}

// OPFS helpers for large original binaries when supported
export async function saveBlobToOpfsIfLarge(fileId: string, blob: Blob): Promise<string | undefined> {
  if (blob.size < 25 * 1024 * 1024) return undefined;
  try {
    const nav = navigator as Navigator & {
      storage?: StorageManager & { getDirectory?: () => Promise<FileSystemDirectoryHandle> };
    };
    if (!nav.storage?.getDirectory) return undefined;
    const root = await nav.storage.getDirectory();
    const dir = await root.getDirectoryHandle('ebookfy_originals', { create: true });
    const handle = await dir.getFileHandle(fileId, { create: true });
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
    return `ebookfy_originals/${fileId}`;
  } catch {
    return undefined;
  }
}

export async function readBlobFromOpfs(opfsPath: string): Promise<Blob | null> {
  try {
    const nav = navigator as Navigator & {
      storage?: StorageManager & { getDirectory?: () => Promise<FileSystemDirectoryHandle> };
    };
    if (!nav.storage?.getDirectory) return null;
    const [, fileName] = opfsPath.split('/');
    if (!fileName) return null;
    const root = await nav.storage.getDirectory();
    const dir = await root.getDirectoryHandle('ebookfy_originals');
    const handle = await dir.getFileHandle(fileName);
    return await handle.getFile();
  } catch {
    return null;
  }
}

export async function removeOpfsFile(opfsPath?: string): Promise<void> {
  if (!opfsPath) return;
  try {
    const nav = navigator as Navigator & {
      storage?: StorageManager & { getDirectory?: () => Promise<FileSystemDirectoryHandle> };
    };
    if (!nav.storage?.getDirectory) return;
    const [, fileName] = opfsPath.split('/');
    if (!fileName) return;
    const root = await nav.storage.getDirectory();
    const dir = await root.getDirectoryHandle('ebookfy_originals');
    await dir.removeEntry(fileName);
  } catch {
    // Ignore missing OPFS file
  }
}

export const dbRepo = {
  async getSettings(): Promise<AppSettings> {
    const db = await openEbookfyDb();
    const tx = db.transaction('settings', 'readonly');
    const res = await reqToPromise<AppSettings | undefined>(
      tx.objectStore('settings').get('app-settings')
    );
    return res
      ? {
          ...DEFAULT_SETTINGS,
          ...res,
          customization: { ...DEFAULT_SETTINGS.customization, ...res.customization },
          storage: { ...DEFAULT_SETTINGS.storage, ...res.storage },
          manhwaPrefs: { ...DEFAULT_SETTINGS.manhwaPrefs, ...res.manhwaPrefs },
          mangaPrefs: { ...DEFAULT_SETTINGS.mangaPrefs, ...res.mangaPrefs },
          bookPrefs: { ...DEFAULT_SETTINGS.bookPrefs, ...res.bookPrefs },
          pdfPrefs: { ...DEFAULT_SETTINGS.pdfPrefs, ...res.pdfPrefs },
          visualFilters: {
            ...DEFAULT_SETTINGS.visualFilters,
            ...(res.visualFilters || {}),
            custom: {
              ...DEFAULT_SETTINGS.visualFilters.custom,
              ...(res.visualFilters?.custom || {}),
            },
          },
          touchZones: {
            ...DEFAULT_SETTINGS.touchZones,
            ...(res.touchZones || {}),
          },
          tts: { ...DEFAULT_SETTINGS.tts, ...(res.tts || {}) },
          aiConfig: { ...DEFAULT_SETTINGS.aiConfig, ...(res.aiConfig || {}) },
          goals: { ...DEFAULT_SETTINGS.goals, ...(res.goals || {}) },
          sync: { ...DEFAULT_SETTINGS.sync, ...(res.sync || {}) },
        }
      : DEFAULT_SETTINGS;
  },

  async saveSettings(settings: AppSettings): Promise<void> {
    const db = await openEbookfyDb();
    const tx = db.transaction('settings', 'readwrite');
    tx.objectStore('settings').put(settings);
    await txDone(tx);
  },

  async getUsers(): Promise<LocalUser[]> {
    const db = await openEbookfyDb();
    const tx = db.transaction('users', 'readonly');
    return reqToPromise(tx.objectStore('users').getAll());
  },

  async getUserById(id: string): Promise<LocalUser | undefined> {
    const db = await openEbookfyDb();
    const tx = db.transaction('users', 'readonly');
    return reqToPromise(tx.objectStore('users').get(id));
  },

  async getUserByUsername(username: string): Promise<LocalUser | undefined> {
    const db = await openEbookfyDb();
    const tx = db.transaction('users', 'readonly');
    const idx = tx.objectStore('users').index('username');
    return reqToPromise(idx.get(username.toLowerCase()));
  },

  async saveUser(user: LocalUser): Promise<void> {
    const db = await openEbookfyDb();
    const tx = db.transaction('users', 'readwrite');
    tx.objectStore('users').put({ ...user, username: user.username.toLowerCase() });
    await txDone(tx);
  },

  async deleteUser(id: string): Promise<void> {
    const db = await openEbookfyDb();
    const tx = db.transaction('users', 'readwrite');
    tx.objectStore('users').delete(id);
    await txDone(tx);
  },

  async getWorks(): Promise<Work[]> {
    const db = await openEbookfyDb();
    const tx = db.transaction('works', 'readonly');
    const list: Work[] = await reqToPromise(tx.objectStore('works').getAll());
    return list.sort((a, b) => (b.lastReadAt || b.importedAt) - (a.lastReadAt || a.importedAt));
  },

  async getWork(id: string): Promise<Work | undefined> {
    const db = await openEbookfyDb();
    const tx = db.transaction('works', 'readonly');
    return reqToPromise(tx.objectStore('works').get(id));
  },

  async findWorkByHash(fileHash: string): Promise<Work | undefined> {
    const db = await openEbookfyDb();
    const tx = db.transaction('works', 'readonly');
    const idx = tx.objectStore('works').index('fileHash');
    return reqToPromise(idx.get(fileHash));
  },

  async saveWork(work: Work): Promise<void> {
    const db = await openEbookfyDb();
    const tx = db.transaction('works', 'readwrite');
    tx.objectStore('works').put(work);
    await txDone(tx);
  },

  async deleteWork(workId: string, deleteFiles = true): Promise<void> {
    const db = await openEbookfyDb();
    const files = await this.getFilesForWork(workId);
    if (deleteFiles) {
      for (const f of files) {
        if (f.opfsPath) await removeOpfsFile(f.opfsPath);
      }
    }

    const tx = db.transaction(['works', 'chapters', 'files', 'bookmarks'], 'readwrite');
    tx.objectStore('works').delete(workId);

    const chapStore = tx.objectStore('chapters');
    const chapKeys = await reqToPromise(chapStore.index('workId').getAllKeys(workId));
    for (const k of chapKeys) chapStore.delete(k);

    if (deleteFiles) {
      const fileStore = tx.objectStore('files');
      const fileKeys = await reqToPromise(fileStore.index('workId').getAllKeys(workId));
      for (const k of fileKeys) fileStore.delete(k);
    }

    const bmStore = tx.objectStore('bookmarks');
    const bmKeys = await reqToPromise(bmStore.index('workId').getAllKeys(workId));
    for (const k of bmKeys) bmStore.delete(k);

    await txDone(tx);
  },

  async getChaptersForWork(workId: string): Promise<Chapter[]> {
    const db = await openEbookfyDb();
    const tx = db.transaction('chapters', 'readonly');
    const list: Chapter[] = await reqToPromise(
      tx.objectStore('chapters').index('workId').getAll(workId)
    );
    return list.sort((a, b) => a.orderIndex - b.orderIndex);
  },

  async saveChapters(chapters: Chapter[]): Promise<void> {
    if (chapters.length === 0) return;
    const db = await openEbookfyDb();
    const tx = db.transaction('chapters', 'readwrite');
    const store = tx.objectStore('chapters');
    for (const ch of chapters) store.put(ch);
    await txDone(tx);
  },

  async getFile(id: string): Promise<StoredFile | undefined> {
    const db = await openEbookfyDb();
    const tx = db.transaction('files', 'readonly');
    const file: StoredFile | undefined = await reqToPromise(tx.objectStore('files').get(id));
    if (file && file.opfsPath && file.blob.size === 0) {
      const opfsBlob = await readBlobFromOpfs(file.opfsPath);
      if (opfsBlob) return { ...file, blob: opfsBlob };
    }
    return file;
  },

  async getFilesForWork(workId: string): Promise<StoredFile[]> {
    const db = await openEbookfyDb();
    const tx = db.transaction('files', 'readonly');
    return reqToPromise(tx.objectStore('files').index('workId').getAll(workId));
  },

  async getAllFilesMetadata(): Promise<Array<Omit<StoredFile, 'blob'> & { size: number }>> {
    const db = await openEbookfyDb();
    const tx = db.transaction('files', 'readonly');
    const all: StoredFile[] = await reqToPromise(tx.objectStore('files').getAll());
    return all.map(({ blob: _b, ...rest }) => rest);
  },

  async saveFile(file: StoredFile): Promise<void> {
    const opfsPath =
      file.kind === 'original' ? await saveBlobToOpfsIfLarge(file.id, file.blob) : undefined;
    const toStore: StoredFile = opfsPath
      ? { ...file, opfsPath, blob: new Blob([], { type: file.mimeType }) }
      : file;

    const db = await openEbookfyDb();
    const tx = db.transaction('files', 'readwrite');
    tx.objectStore('files').put(toStore);
    await txDone(tx);
  },

  async saveFilesBulk(files: StoredFile[]): Promise<void> {
    if (files.length === 0) return;
    const db = await openEbookfyDb();
    const tx = db.transaction('files', 'readwrite');
    const store = tx.objectStore('files');
    for (const file of files) store.put(file);
    await txDone(tx);
  },

  async clearCacheAndThumbnails(kind: 'cache' | 'thumbnail' | 'both'): Promise<number> {
    const db = await openEbookfyDb();
    const tx = db.transaction('files', 'readwrite');
    const store = tx.objectStore('files');
    const all: StoredFile[] = await reqToPromise(store.getAll());
    let freed = 0;
    for (const f of all) {
      if (
        (kind === 'cache' && f.kind === 'cache') ||
        (kind === 'thumbnail' && f.kind === 'thumbnail') ||
        (kind === 'both' && (f.kind === 'cache' || f.kind === 'thumbnail'))
      ) {
        freed += f.size;
        store.delete(f.id);
      }
    }
    await txDone(tx);
    return freed;
  },

  async getCollections(): Promise<Collection[]> {
    const db = await openEbookfyDb();
    const tx = db.transaction('collections', 'readonly');
    const list: Collection[] = await reqToPromise(tx.objectStore('collections').getAll());
    return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  },

  async saveCollection(col: Collection): Promise<void> {
    const db = await openEbookfyDb();
    const tx = db.transaction('collections', 'readwrite');
    tx.objectStore('collections').put(col);
    await txDone(tx);
  },

  async deleteCollection(id: string): Promise<void> {
    const db = await openEbookfyDb();
    const works = await this.getWorks();
    const tx = db.transaction(['collections', 'works'], 'readwrite');
    tx.objectStore('collections').delete(id);
    const workStore = tx.objectStore('works');
    for (const w of works) {
      if (w.collectionIds.includes(id)) {
        workStore.put({ ...w, collectionIds: w.collectionIds.filter((c) => c !== id) });
      }
    }
    await txDone(tx);
  },

  async getBookmarksForWork(workId: string): Promise<Bookmark[]> {
    const db = await openEbookfyDb();
    const tx = db.transaction('bookmarks', 'readonly');
    const list: Bookmark[] = await reqToPromise(
      tx.objectStore('bookmarks').index('workId').getAll(workId)
    );
    return list.sort((a, b) => b.createdAt - a.createdAt);
  },

  async saveBookmark(bm: Bookmark): Promise<void> {
    const db = await openEbookfyDb();
    const tx = db.transaction('bookmarks', 'readwrite');
    tx.objectStore('bookmarks').put(bm);
    await txDone(tx);
  },

  async deleteBookmark(id: string): Promise<void> {
    const db = await openEbookfyDb();
    const tx = db.transaction('bookmarks', 'readwrite');
    tx.objectStore('bookmarks').delete(id);
    await txDone(tx);
  },

  async getAllBookmarks(): Promise<Bookmark[]> {
    const db = await openEbookfyDb();
    const tx = db.transaction('bookmarks', 'readonly');
    const list: Bookmark[] = await reqToPromise(tx.objectStore('bookmarks').getAll());
    return list.sort((a, b) => b.createdAt - a.createdAt);
  },

  async getHistory(): Promise<HistoryEntry[]> {
    const db = await openEbookfyDb();
    const tx = db.transaction('history', 'readonly');
    const list: HistoryEntry[] = await reqToPromise(tx.objectStore('history').getAll());
    return list.sort((a, b) => b.timestamp - a.timestamp);
  },

  async addHistoryEntry(entry: HistoryEntry): Promise<void> {
    const db = await openEbookfyDb();
    const tx = db.transaction('history', 'readwrite');
    tx.objectStore('history').put(entry);
    await txDone(tx);
  },

  async clearHistory(): Promise<void> {
    const db = await openEbookfyDb();
    const tx = db.transaction('history', 'readwrite');
    tx.objectStore('history').clear();
    await txDone(tx);
  },

  async getVocab(): Promise<VocabEntry[]> {
    const db = await openEbookfyDb();
    const tx = db.transaction('vocab', 'readonly');
    const list: VocabEntry[] = await reqToPromise(tx.objectStore('vocab').getAll());
    return list.sort((a, b) => b.createdAt - a.createdAt);
  },

  async saveVocabEntry(entry: VocabEntry): Promise<void> {
    const db = await openEbookfyDb();
    const tx = db.transaction('vocab', 'readwrite');
    tx.objectStore('vocab').put(entry);
    await txDone(tx);
  },

  async deleteVocabEntry(id: string): Promise<void> {
    const db = await openEbookfyDb();
    const tx = db.transaction('vocab', 'readwrite');
    tx.objectStore('vocab').delete(id);
    await txDone(tx);
  },

  async getReadingSessions(): Promise<ReadingSession[]> {
    const db = await openEbookfyDb();
    const tx = db.transaction('readingSessions', 'readonly');
    const list: ReadingSession[] = await reqToPromise(tx.objectStore('readingSessions').getAll());
    return list.sort((a, b) => b.timestamp - a.timestamp);
  },

  async addReadingSession(session: ReadingSession): Promise<void> {
    const db = await openEbookfyDb();
    const tx = db.transaction('readingSessions', 'readwrite');
    tx.objectStore('readingSessions').put(session);
    await txDone(tx);
  },

  async getSavedFilters(): Promise<SavedFilter[]> {
    const db = await openEbookfyDb();
    const tx = db.transaction('savedFilters', 'readonly');
    const list: SavedFilter[] = await reqToPromise(tx.objectStore('savedFilters').getAll());
    return list.sort((a, b) => b.createdAt - a.createdAt);
  },

  async saveFilter(filter: SavedFilter): Promise<void> {
    const db = await openEbookfyDb();
    const tx = db.transaction('savedFilters', 'readwrite');
    tx.objectStore('savedFilters').put(filter);
    await txDone(tx);
  },

  async deleteSavedFilter(id: string): Promise<void> {
    const db = await openEbookfyDb();
    const tx = db.transaction('savedFilters', 'readwrite');
    tx.objectStore('savedFilters').delete(id);
    await txDone(tx);
  },
};
