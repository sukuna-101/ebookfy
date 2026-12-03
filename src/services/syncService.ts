import { dbRepo } from '../db/ebookfyDb';
import type { Bookmark, ReadingSession, SyncConfig, VocabEntry, Work } from '../types/ebookfy';
import { decryptBytesWithPassword, encryptBytesWithPassword } from '../utils/cryptoAuth';

export interface SyncStateSnapshot {
  version: 1;
  exportedAt: number;
  worksProgress: Array<
    Pick<
      Work,
      | 'id'
      | 'fileHash'
      | 'currentChapterId'
      | 'currentPage'
      | 'scrollOffset'
      | 'progress'
      | 'status'
      | 'isFavorite'
      | 'inReadingQueue'
      | 'completedChapterIds'
      | 'readerConfig'
      | 'lastReadAt'
    >
  >;
  bookmarks: Bookmark[];
  vocab: VocabEntry[];
  sessions: ReadingSession[];
}

/**
 * S1: Builds an E2EE encrypted sync snapshot (progress, bookmarks, vocab, reading sessions)
 * so user data is never readable by any intermediary server.
 */
export async function buildEncryptedSyncPayload(passphrase: string): Promise<Uint8Array> {
  if (!passphrase || passphrase.length < 6) {
    throw new Error('Defina uma frase secreta de sincronia com pelo menos 6 caracteres.');
  }
  const [works, bookmarks, vocab, sessions] = await Promise.all([
    dbRepo.getWorks(),
    dbRepo.getAllBookmarks(),
    dbRepo.getVocab(),
    dbRepo.getReadingSessions(),
  ]);

  const snapshot: SyncStateSnapshot = {
    version: 1,
    exportedAt: Date.now(),
    worksProgress: works.map((w) => ({
      id: w.id,
      fileHash: w.fileHash,
      currentChapterId: w.currentChapterId,
      currentPage: w.currentPage,
      scrollOffset: w.scrollOffset,
      progress: w.progress,
      status: w.status,
      isFavorite: w.isFavorite,
      inReadingQueue: w.inReadingQueue,
      completedChapterIds: w.completedChapterIds,
      readerConfig: w.readerConfig,
      lastReadAt: w.lastReadAt,
    })),
    bookmarks,
    vocab,
    sessions,
  };

  const bytes = new TextEncoder().encode(JSON.stringify(snapshot));
  return encryptBytesWithPassword(bytes, passphrase);
}

export async function applyEncryptedSyncPayload(
  encryptedBytes: Uint8Array,
  passphrase: string
): Promise<{ updatedWorks: number; mergedBookmarks: number }> {
  const plainBytes = await decryptBytesWithPassword(encryptedBytes, passphrase);
  const snapshot = JSON.parse(new TextDecoder().decode(plainBytes)) as SyncStateSnapshot;
  const works = await dbRepo.getWorks();
  const byHash = new Map(works.map((w) => [w.fileHash, w]));

  let updatedWorks = 0;
  for (const remote of snapshot.worksProgress || []) {
    const local = byHash.get(remote.fileHash);
    if (!local) continue;
    if ((remote.lastReadAt || 0) >= (local.lastReadAt || 0)) {
      await dbRepo.saveWork({
        ...local,
        currentChapterId: remote.currentChapterId,
        currentPage: remote.currentPage,
        scrollOffset: remote.scrollOffset,
        progress: remote.progress,
        status: remote.status,
        isFavorite: remote.isFavorite,
        inReadingQueue: remote.inReadingQueue,
        completedChapterIds: remote.completedChapterIds,
        readerConfig: remote.readerConfig,
        lastReadAt: remote.lastReadAt,
      });
      updatedWorks++;
    }
  }

  let mergedBookmarks = 0;
  for (const bm of snapshot.bookmarks || []) {
    await dbRepo.saveBookmark(bm);
    mergedBookmarks++;
  }
  for (const v of snapshot.vocab || []) {
    await dbRepo.saveVocabEntry(v);
  }
  for (const s of snapshot.sessions || []) {
    await dbRepo.addReadingSession(s);
  }

  return { updatedWorks, mergedBookmarks };
}

export async function pushWebDavSync(config: SyncConfig): Promise<void> {
  if (!config.enabled) throw new Error('Sincronia opt-in desativada.');
  if (!config.webdavUrl.trim()) throw new Error('Informe a URL do endpoint WebDAV.');
  const payload = await buildEncryptedSyncPayload(config.passphrase);
  const targetUrl = config.webdavUrl.replace(/\/$/, '') + '/ebookfy-sync-e2ee.bin';
  const headers: Record<string, string> = { 'Content-Type': 'application/octet-stream' };
  if (config.username.trim()) {
    headers.Authorization = `Basic ${btoa(`${config.username}:${config.passphrase}`)}`;
  }
  const res = await fetch(targetUrl, {
    method: 'PUT',
    headers,
    body: new Blob([new Uint8Array(payload)]),
  });
  if (!res.ok) throw new Error(`Falha ao enviar pacote E2EE (HTTP ${res.status}).`);
}

export async function pullWebDavSync(
  config: SyncConfig
): Promise<{ updatedWorks: number; mergedBookmarks: number }> {
  if (!config.enabled) throw new Error('Sincronia opt-in desativada.');
  if (!config.webdavUrl.trim()) throw new Error('Informe a URL do endpoint WebDAV.');
  const targetUrl = config.webdavUrl.replace(/\/$/, '') + '/ebookfy-sync-e2ee.bin';
  const headers: Record<string, string> = {};
  if (config.username.trim()) {
    headers.Authorization = `Basic ${btoa(`${config.username}:${config.passphrase}`)}`;
  }
  const res = await fetch(targetUrl, { method: 'GET', headers });
  if (!res.ok) throw new Error(`Falha ao baixar pacote E2EE (HTTP ${res.status}).`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  return applyEncryptedSyncPayload(bytes, config.passphrase);
}
