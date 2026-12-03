import JSZip from 'jszip';
import { dbRepo } from '../db/ebookfyDb';
import type {
  AppSettings,
  Bookmark,
  Chapter,
  Collection,
  HistoryEntry,
  Work,
} from '../types/ebookfy';
import {
  decryptBytesWithPassword,
  encryptBytesWithPassword,
  sha256Hex,
} from '../utils/cryptoAuth';

export interface BackupManifest {
  version: '1.0';
  app: 'Ebookfy';
  createdAt: number;
  checksumSha256: string;
  workCount: number;
  chapterCount: number;
  fileCount: number;
  includesSettings: boolean;
}

export interface BackupPayload {
  works: Work[];
  chapters: Chapter[];
  collections: Collection[];
  bookmarks: Bookmark[];
  history: HistoryEntry[];
  settings?: AppSettings;
  filesMeta: Array<{
    id: string;
    workId: string;
    kind: 'original' | 'page' | 'cover' | 'thumbnail' | 'cache';
    name: string;
    mimeType: string;
    size: number;
    zipPath: string;
  }>;
}

export const backupService = {
  async createBackupBlob(options: {
    selectedWorkIds?: string[];
    includeSettings: boolean;
    password?: string;
    onProgress?: (pct: number, stage: string) => void;
  }): Promise<{ blob: Blob; filename: string; manifest: BackupManifest }> {
    const allWorks = await dbRepo.getWorks();
    const targetWorks = options.selectedWorkIds?.length
      ? allWorks.filter((w) => options.selectedWorkIds!.includes(w.id))
      : allWorks;

    const targetIds = new Set(targetWorks.map((w) => w.id));
    const chapters: Chapter[] = [];
    for (const w of targetWorks) {
      const chs = await dbRepo.getChaptersForWork(w.id);
      chapters.push(...chs);
    }

    const collections = await dbRepo.getCollections();
    const bookmarks = (await dbRepo.getAllBookmarks()).filter((b) => targetIds.has(b.workId));
    const history = (await dbRepo.getHistory()).filter((h) => targetIds.has(h.workId));
    const settings = options.includeSettings ? await dbRepo.getSettings() : undefined;

    const zip = new JSZip();
    const filesMeta: BackupPayload['filesMeta'] = [];
    let fileIdx = 0;

    for (const w of targetWorks) {
      const workFiles = await dbRepo.getFilesForWork(w.id);
      for (const meta of workFiles) {
        if (meta.kind === 'cache') continue;
        const fullFile = await dbRepo.getFile(meta.id);
        if (!fullFile) continue;
        const zipPath = `files/${w.id}/${fullFile.id}_${fullFile.name}`;
        zip.file(zipPath, fullFile.blob);
        filesMeta.push({
          id: fullFile.id,
          workId: fullFile.workId,
          kind: fullFile.kind,
          name: fullFile.name,
          mimeType: fullFile.mimeType,
          size: fullFile.size,
          zipPath,
        });
        fileIdx++;
        options.onProgress?.(
          Math.min(75, Math.round((fileIdx / Math.max(1, targetWorks.length * 4)) * 70)),
          `Empacotando arquivo ${fullFile.name}`
        );
      }
    }

    const payload: BackupPayload = {
      works: targetWorks,
      chapters,
      collections,
      bookmarks,
      history,
      settings,
      filesMeta,
    };

    const payloadJson = JSON.stringify(payload);
    const checksumSha256 = await sha256Hex(payloadJson);
    const manifest: BackupManifest = {
      version: '1.0',
      app: 'Ebookfy',
      createdAt: Date.now(),
      checksumSha256,
      workCount: targetWorks.length,
      chapterCount: chapters.length,
      fileCount: filesMeta.length,
      includesSettings: options.includeSettings,
    };

    zip.file('manifest.json', JSON.stringify(manifest, null, 2));
    zip.file('data.json', payloadJson);

    options.onProgress?.(85, 'Gerando arquivo ZIP de backup');
    const zipBytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });

    const dateTag = new Date().toISOString().slice(0, 10);
    if (options.password && options.password.trim().length > 0) {
      options.onProgress?.(94, 'Criptografando backup com AES-256');
      const encrypted = await encryptBytesWithPassword(zipBytes, options.password);
      return {
        blob: new Blob([new Uint8Array(encrypted)], { type: 'application/octet-stream' }),
        filename: `ebookfy-backup-${dateTag}.ebkbackup`,
        manifest,
      };
    }

    return {
      blob: new Blob([new Uint8Array(zipBytes)], { type: 'application/zip' }),
      filename: `ebookfy-backup-${dateTag}.zip`,
      manifest,
    };
  },

  async inspectBackup(
    file: File,
    password?: string
  ): Promise<{ manifest: BackupManifest; payload: BackupPayload; zip: JSZip }> {
    let rawBytes = new Uint8Array(await file.arrayBuffer());
    const header = new TextDecoder().decode(rawBytes.slice(0, 7));

    if (header === 'EBKENC1') {
      if (!password) {
        throw new Error('PASSWORD_REQUIRED');
      }
      rawBytes = new Uint8Array(await decryptBytesWithPassword(rawBytes, password));
    }

    const zip = await JSZip.loadAsync(rawBytes);
    const manifestRaw = await zip.file('manifest.json')?.async('string');
    const dataRaw = await zip.file('data.json')?.async('string');
    if (!manifestRaw || !dataRaw) {
      throw new Error('Backup inválido: manifesto ou dados ausentes.');
    }

    const manifest = JSON.parse(manifestRaw) as BackupManifest;
    const actualChecksum = await sha256Hex(dataRaw);
    if (actualChecksum !== manifest.checksumSha256) {
      throw new Error('Verificação de integridade falhou: o backup está corrompido ou alterado.');
    }

    const payload = JSON.parse(dataRaw) as BackupPayload;
    return { manifest, payload, zip };
  },

  async restoreBackup(
    file: File,
    options: { password?: string; skipDuplicates: boolean }
  ): Promise<{ restoredWorks: number; skippedDuplicates: number }> {
    const { payload, zip } = await this.inspectBackup(file, options.password);

    for (const col of payload.collections || []) {
      await dbRepo.saveCollection(col);
    }

    if (payload.settings) {
      await dbRepo.saveSettings(payload.settings);
    }

    let restoredWorks = 0;
    let skippedDuplicates = 0;

    for (const work of payload.works || []) {
      const existing = await dbRepo.findWorkByHash(work.fileHash);
      if (existing && options.skipDuplicates) {
        skippedDuplicates++;
        continue;
      }

      const workFilesMeta = (payload.filesMeta || []).filter((f) => f.workId === work.id);
      for (const fm of workFilesMeta) {
        const zFile = zip.file(fm.zipPath);
        if (!zFile) continue;
        const bytes = await zFile.async('uint8array');
        const blob = new Blob([new Uint8Array(bytes)], { type: fm.mimeType });
        await dbRepo.saveFile({
          id: fm.id,
          workId: fm.workId,
          kind: fm.kind,
          name: fm.name,
          mimeType: fm.mimeType,
          size: blob.size,
          blob,
          createdAt: Date.now(),
        });
      }

      const workChapters = (payload.chapters || []).filter((c) => c.workId === work.id);
      await dbRepo.saveChapters(workChapters);
      await dbRepo.saveWork(work);

      for (const bm of (payload.bookmarks || []).filter((b) => b.workId === work.id)) {
        await dbRepo.saveBookmark(bm);
      }
      for (const h of (payload.history || []).filter((e) => e.workId === work.id)) {
        await dbRepo.addHistoryEntry(h);
      }

      restoredWorks++;
    }

    return { restoredWorks, skippedDuplicates };
  },
};
