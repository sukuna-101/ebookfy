import JSZip from 'jszip';
import { dbRepo } from '../db/ebookfyDb';
import type {
  Chapter,
  ImportJob,
  PendingChapterReview,
  StoredFile,
  Work,
  WorkCategory,
  WorkFormat,
  WorkReaderOverride,
} from '../types/ebookfy';
import { sha256Hex } from '../utils/cryptoAuth';
import {
  detectMagicSignature,
  getExtension,
  IMAGE_EXTENSIONS,
  inferCategoryAndFormat,
  isAllowedImportExtension,
  sanitizeArchiveEntryPath,
  validateZipBombSafety,
} from '../utils/fileSecurity';
import { naturalCompare, organizeImageEntriesIntoChapters } from '../utils/naturalSort';
import {
  type ExtractedDocumentMetadata,
  parseComicInfoXml,
  parseDocxCoreMetadataXml,
  parseFb2Xml,
  parseMobiBinary,
  parseOdtXmlToHtml,
  parseRtfToText,
  parseTarEntries,
  plainTextToHtml,
  resolveRelativeZipPath,
  sanitizeDocumentHtml,
  splitTextIntoChapters,
  stripHtmlToText,
} from '../utils/parsers';

export interface StagedArchiveData {
  workId: string;
  fileHash: string;
  totalBytes: number;
  originalFileName: string;
  title: string;
  category: WorkCategory;
  format: WorkFormat;
  extractedMeta?: ExtractedDocumentMetadata;
  drafts: Array<{
    id: string;
    title: string;
    volumeNumber: number | null;
    chapterNumber: number | null;
    entries: Array<{ path: string; name: string; size: number; getBlob: () => Promise<Blob> }>;
  }>;
}

const stagedReviews = new Map<string, StagedArchiveData>();

async function yieldToMain(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

function getMimeFromExt(name: string): string {
  const ext = getExtension(name);
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'avif') return 'image/avif';
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'epub') return 'application/epub+zip';
  if (ext === 'cbz' || ext === 'zip') return 'application/zip';
  return 'application/octet-stream';
}

async function computeFileFingerprint(file: File): Promise<string> {
  if (file.size <= 32 * 1024 * 1024) {
    return sha256Hex(await file.arrayBuffer());
  }
  const head = await file.slice(0, 2 * 1024 * 1024).arrayBuffer();
  const tail = await file.slice(Math.max(0, file.size - 2 * 1024 * 1024)).arrayBuffer();
  const combined = new Uint8Array(head.byteLength + tail.byteLength + 16);
  combined.set(new Uint8Array(head), 0);
  combined.set(new Uint8Array(tail), head.byteLength);
  const sizeBytes = new TextEncoder().encode(`${file.size}:${file.name}`);
  combined.set(sizeBytes.slice(0, 16), head.byteLength + tail.byteLength);
  return sha256Hex(combined);
}

async function checkDeviceQuota(neededBytes: number): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return;
  try {
    const estimate = await navigator.storage.estimate();
    if (estimate.quota && estimate.usage !== undefined) {
      const available = estimate.quota - estimate.usage;
      if (neededBytes > available * 0.95) {
        throw new Error(
          `Espaço insuficiente no navegador (${Math.round(available / (1024 * 1024))} MB disponíveis).`
        );
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Espaço insuficiente')) throw err;
  }
}

async function createImageThumbnail(blob: Blob): Promise<{ thumbBlob: Blob; isTallStrip: boolean }> {
  if (typeof createImageBitmap === 'undefined' || typeof document === 'undefined') {
    return { thumbBlob: blob, isTallStrip: false };
  }
  try {
    const bitmap = await createImageBitmap(blob);
    const isTallStrip = bitmap.height > bitmap.width * 2.1;
    const targetW = Math.min(360, bitmap.width);
    const targetH = Math.round((bitmap.height / bitmap.width) * targetW);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, targetW);
    canvas.height = Math.max(1, Math.min(540, targetH));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return { thumbBlob: blob, isTallStrip };
    }
    ctx.drawImage(bitmap, 0, 0, canvas.width, (bitmap.height / bitmap.width) * canvas.width);
    bitmap.close();
    const out = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.82)
    );
    return { thumbBlob: out || blob, isTallStrip };
  } catch {
    return { thumbBlob: blob, isTallStrip: false };
  }
}

async function decompressGzip(blob: Blob): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('gzip');
    const stream = blob.stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  throw new Error('Descompressão GZIP nativa indisponível neste navegador.');
}

function defaultReaderConfigForCategory(
  category: WorkCategory,
  meta?: ExtractedDocumentMetadata
): WorkReaderOverride | undefined {
  if (
    category === 'Manhwas' ||
    category === 'Manhuas' ||
    category === 'Webtoons' ||
    meta?.mangaReadingHint === 'webtoon'
  ) {
    return { visualMode: 'vertical', direction: 'ltr', panelGap: 0 };
  }
  if (meta?.mangaReadingHint === 'rtl' || category === 'Mangás') {
    return { visualMode: 'paged', direction: 'rtl' };
  }
  if (meta?.mangaReadingHint === 'ltr' || category === 'HQs') {
    return { visualMode: 'paged', direction: 'ltr' };
  }
  return undefined;
}

export interface ImportCallbacks {
  onJobUpdate: (job: ImportJob) => void;
  onNeedsReview: (review: PendingChapterReview) => void;
  onWorkImported: (work: Work) => void;
  onResolveDuplicate?: (existingWork: Work, fileName: string) => Promise<'replace' | 'skip'>;
  onWorkReplaced?: (oldWorkId: string) => void;
  signal?: AbortSignal;
}

export async function finalizeStagedReview(
  jobId: string,
  orderedChapters: Array<{ id: string; title: string; volumeNumber: number | null; chapterNumber: number | null }>,
  workTitle: string,
  category: WorkCategory,
  callbacks: ImportCallbacks
): Promise<void> {
  const staged = stagedReviews.get(jobId);
  if (!staged) return;
  stagedReviews.delete(jobId);

  const byId = new Map(staged.drafts.map((d) => [d.id, d]));
  const sortedDrafts = orderedChapters
    .map((c) => {
      const found = byId.get(c.id);
      if (!found) return null;
      return { ...found, title: c.title, volumeNumber: c.volumeNumber, chapterNumber: c.chapterNumber };
    })
    .filter((d): d is NonNullable<typeof d> => d !== null);

  await persistChapterDrafts({ ...staged, title: workTitle, category, drafts: sortedDrafts }, jobId, callbacks);
}

export function discardStagedReview(jobId: string): void {
  stagedReviews.delete(jobId);
}

async function persistChapterDrafts(
  data: StagedArchiveData,
  jobId: string,
  callbacks: ImportCallbacks
): Promise<void> {
  const chapters: Chapter[] = [];
  const totalPagesAll = data.drafts.reduce((sum, d) => sum + d.entries.length, 0);
  let processed = 0;
  let coverFileId: string | null = null;
  let detectedCategory = data.category;

  for (let cIdx = 0; cIdx < data.drafts.length; cIdx++) {
    if (callbacks.signal?.aborted) throw new DOMException('Importação cancelada pelo usuário.', 'AbortError');
    const draft = data.drafts[cIdx];
    const chapterId = crypto.randomUUID();
    const pageFileIds: string[] = [];

    for (let pIdx = 0; pIdx < draft.entries.length; pIdx++) {
      if (callbacks.signal?.aborted) throw new DOMException('Importação cancelada pelo usuário.', 'AbortError');
      const entry = draft.entries[pIdx];
      const pageBlob = await entry.getBlob();
      const pageId = crypto.randomUUID();
      pageFileIds.push(pageId);

      const stored: StoredFile = {
        id: pageId,
        workId: data.workId,
        kind: 'page',
        name: entry.name,
        mimeType: pageBlob.type || getMimeFromExt(entry.name),
        size: pageBlob.size,
        blob: pageBlob,
        createdAt: Date.now(),
      };
      await dbRepo.saveFile(stored);

      if (!coverFileId && cIdx === 0 && pIdx === 0) {
        const { thumbBlob, isTallStrip } = await createImageThumbnail(pageBlob);
        if (isTallStrip && detectedCategory === 'Mangás') {
          detectedCategory = 'Manhwas';
        }
        coverFileId = crypto.randomUUID();
        await dbRepo.saveFile({
          id: coverFileId,
          workId: data.workId,
          kind: 'cover',
          name: 'cover.jpg',
          mimeType: thumbBlob.type || 'image/jpeg',
          size: thumbBlob.size,
          blob: thumbBlob,
          createdAt: Date.now(),
        });
      }

      processed++;
      const pct = Math.min(96, Math.round((processed / Math.max(1, totalPagesAll)) * 90) + 5);
      callbacks.onJobUpdate({
        id: jobId,
        fileName: data.originalFileName,
        format: data.format.toUpperCase(),
        totalBytes: data.totalBytes,
        processedFiles: processed,
        totalFilesEstimate: totalPagesAll,
        progress: pct,
        stage: `Salvando ${draft.title} (${pIdx + 1}/${draft.entries.length})`,
        status: 'running',
      });
      if (pIdx % 6 === 0) await yieldToMain();
    }

    chapters.push({
      id: chapterId,
      workId: data.workId,
      orderIndex: cIdx,
      volumeNumber: draft.volumeNumber,
      chapterNumber: draft.chapterNumber,
      title: draft.title,
      pageFileIds,
      pageCount: pageFileIds.length,
    });
  }

  await dbRepo.saveChapters(chapters);
  const meta = data.extractedMeta;

  const work: Work = {
    id: data.workId,
    title: meta?.title || data.title,
    author: meta?.author || 'Autor local',
    category: detectedCategory,
    format: data.format,
    series: meta?.series,
    seriesNumber: meta?.seriesNumber,
    genre: meta?.genre,
    tags: meta?.tags,
    description:
      meta?.description ||
      `${chapters.length} capítulo(s) · ${totalPagesAll} página(s) importadas localmente.`,
    coverFileId,
    totalChapters: chapters.length,
    totalPages: totalPagesAll,
    currentChapterId: chapters[0]?.id || null,
    currentPage: 0,
    scrollOffset: 0,
    progress: 0,
    status: 'not_started',
    isFavorite: false,
    collectionIds: [],
    readerConfig: defaultReaderConfigForCategory(detectedCategory, meta),
    fileHash: data.fileHash,
    totalBytes: data.totalBytes,
    originalFileName: data.originalFileName,
    locationLabel: 'Armazenamento local (IndexedDB)',
    lastReadAt: null,
    importedAt: Date.now(),
  };

  await dbRepo.saveWork(work);
  callbacks.onJobUpdate({
    id: jobId,
    fileName: data.originalFileName,
    format: data.format.toUpperCase(),
    totalBytes: data.totalBytes,
    processedFiles: totalPagesAll,
    totalFilesEstimate: totalPagesAll,
    progress: 100,
    stage: 'Importação concluída',
    status: 'completed',
    workId: work.id,
  });
  callbacks.onWorkImported(work);
}

async function importPdfFile(
  file: File,
  workId: string,
  fileHash: string,
  jobId: string,
  overrideCategory: WorkCategory | undefined,
  callbacks: ImportCallbacks
): Promise<void> {
  // R19: Code-split heavy pdfjs-dist parser dynamically
  const pdfjsLib = await import('pdfjs-dist');
  if (typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `${import.meta.env.BASE_URL}pdf.worker.min.mjs`;
  }

  const { category } = inferCategoryAndFormat(file.name, overrideCategory);
  const originalId = crypto.randomUUID();
  await dbRepo.saveFile({
    id: originalId,
    workId,
    kind: 'original',
    name: file.name,
    mimeType: 'application/pdf',
    size: file.size,
    blob: file,
    createdAt: Date.now(),
  });

  callbacks.onJobUpdate({
    id: jobId,
    fileName: file.name,
    format: 'PDF',
    totalBytes: file.size,
    processedFiles: 0,
    totalFilesEstimate: 1,
    progress: 35,
    stage: 'Analisando páginas e metadados do PDF',
    status: 'running',
  });

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdfDoc = await loadingTask.promise;
  const pageCount = pdfDoc.numPages;

  let pdfTitle = file.name.replace(/\.pdf$/i, '').trim() || 'Documento PDF';
  let pdfAuthor = 'Documento local';
  try {
    const meta = await pdfDoc.getMetadata();
    const info = meta?.info as Record<string, unknown> | undefined;
    if (typeof info?.Title === 'string' && info.Title.trim()) pdfTitle = info.Title.trim();
    if (typeof info?.Author === 'string' && info.Author.trim()) pdfAuthor = info.Author.trim();
  } catch {
    // ignore missing PDF info dictionary
  }

  let coverFileId: string | null = null;
  if (pageCount >= 1 && typeof document !== 'undefined') {
    const firstPage = await pdfDoc.getPage(1);
    const viewport = firstPage.getViewport({ scale: 0.65, rotation: firstPage.rotate });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await firstPage.render({ canvasContext: ctx, viewport, canvas }).promise;
      const thumbBlob = await new Promise<Blob | null>((res) =>
        canvas.toBlob((b) => res(b), 'image/jpeg', 0.85)
      );
      if (thumbBlob) {
        coverFileId = crypto.randomUUID();
        await dbRepo.saveFile({
          id: coverFileId,
          workId,
          kind: 'cover',
          name: 'cover.jpg',
          mimeType: 'image/jpeg',
          size: thumbBlob.size,
          blob: thumbBlob,
          createdAt: Date.now(),
        });
      }
    }
  }
  await loadingTask.destroy();

  const chapter: Chapter = {
    id: crypto.randomUUID(),
    workId,
    orderIndex: 0,
    volumeNumber: null,
    chapterNumber: 1,
    title: 'Documento completo',
    pageFileIds: [originalId],
    pageCount,
  };
  await dbRepo.saveChapters([chapter]);

  const work: Work = {
    id: workId,
    title: pdfTitle,
    author: pdfAuthor,
    category,
    format: 'pdf',
    description: `Documento PDF com ${pageCount} página(s). Orientação original preservada.`,
    coverFileId,
    totalChapters: 1,
    totalPages: pageCount,
    currentChapterId: chapter.id,
    currentPage: 1,
    scrollOffset: 0,
    progress: 0,
    status: 'not_started',
    isFavorite: false,
    collectionIds: [],
    fileHash,
    totalBytes: file.size,
    originalFileName: file.name,
    locationLabel: file.size >= 25 * 1024 * 1024 ? 'OPFS / Local' : 'IndexedDB Local',
    lastReadAt: null,
    importedAt: Date.now(),
  };

  await dbRepo.saveWork(work);
  callbacks.onJobUpdate({
    id: jobId,
    fileName: file.name,
    format: 'PDF',
    totalBytes: file.size,
    processedFiles: 1,
    totalFilesEstimate: 1,
    progress: 100,
    stage: 'PDF importado',
    status: 'completed',
    workId: work.id,
  });
  callbacks.onWorkImported(work);
}

async function importEpubFile(
  file: File,
  workId: string,
  fileHash: string,
  jobId: string,
  overrideCategory: WorkCategory | undefined,
  callbacks: ImportCallbacks
): Promise<void> {
  const settings = await dbRepo.getSettings();
  const maxEntryBytes = settings.storage.maxImportEntryMb * 1024 * 1024;
  const zip = await JSZip.loadAsync(file);

  const containerXml = await zip.file('META-INF/container.xml')?.async('string');
  let opfPath = '';
  if (containerXml) {
    const match = containerXml.match(/full-path=["']([^"']+)["']/i);
    if (match) opfPath = sanitizeArchiveEntryPath(match[1]).normalized;
  }
  if (!opfPath) {
    opfPath = Object.keys(zip.files).find((k) => k.toLowerCase().endsWith('.opf')) || '';
  }

  let title = file.name.replace(/\.epub$/i, '').trim();
  let author = 'Autor desconhecido';
  let description = '';
  let series: string | undefined;
  let genre: string | undefined;
  const tags: string[] = [];
  let coverFileId: string | null = null;
  const chapters: Chapter[] = [];

  if (opfPath && zip.file(opfPath)) {
    const opfXml = await zip.file(opfPath)!.async('string');
    const doc = new DOMParser().parseFromString(opfXml, 'application/xml');

    const titleEl = doc.getElementsByTagName('dc:title')[0] || doc.getElementsByTagName('title')[0];
    if (titleEl?.textContent?.trim()) title = titleEl.textContent.trim();

    const creatorEl =
      doc.getElementsByTagName('dc:creator')[0] || doc.getElementsByTagName('creator')[0];
    if (creatorEl?.textContent?.trim()) author = creatorEl.textContent.trim();

    const descEl =
      doc.getElementsByTagName('dc:description')[0] || doc.getElementsByTagName('description')[0];
    if (descEl?.textContent?.trim()) description = stripHtmlToText(descEl.textContent);

    const subjectEls = Array.from(doc.getElementsByTagName('dc:subject'));
    for (const s of subjectEls) {
      const val = s.textContent?.trim();
      if (val) tags.push(val);
    }
    if (tags.length > 0) genre = tags[0];

    const metas = Array.from(doc.getElementsByTagName('meta'));
    const seriesMeta = metas.find(
      (m) =>
        m.getAttribute('name') === 'calibre:series' ||
        m.getAttribute('property') === 'belongs-to-collection'
    );
    if (seriesMeta) {
      series = (seriesMeta.getAttribute('content') || seriesMeta.textContent || '').trim() || undefined;
    }

    const manifestItems = new Map<string, { href: string; mediaType: string; properties: string }>();
    for (const item of Array.from(doc.getElementsByTagName('item'))) {
      const id = item.getAttribute('id') || '';
      const href = item.getAttribute('href') || '';
      const mediaType = item.getAttribute('media-type') || '';
      const properties = item.getAttribute('properties') || '';
      if (id && href) manifestItems.set(id, { href: decodeURIComponent(href), mediaType, properties });
    }

    let coverHref = '';
    for (const item of manifestItems.values()) {
      if (item.properties.includes('cover-image')) {
        coverHref = item.href;
        break;
      }
    }
    if (!coverHref) {
      const coverMeta = metas.find((m) => m.getAttribute('name') === 'cover');
      const coverId = coverMeta?.getAttribute('content');
      if (coverId && manifestItems.has(coverId)) coverHref = manifestItems.get(coverId)!.href;
    }
    if (coverHref) {
      const resolvedCover = resolveRelativeZipPath(opfPath, coverHref);
      const coverZipEntry = zip.file(resolvedCover);
      if (coverZipEntry) {
        const blob = await coverZipEntry.async('blob');
        if (blob.size <= maxEntryBytes) {
          coverFileId = crypto.randomUUID();
          await dbRepo.saveFile({
            id: coverFileId,
            workId,
            kind: 'cover',
            name: 'cover.jpg',
            mimeType: blob.type || 'image/jpeg',
            size: blob.size,
            blob,
            createdAt: Date.now(),
          });
        }
      }
    }

    const spineRefs = Array.from(doc.getElementsByTagName('itemref')).map(
      (el) => el.getAttribute('idref') || ''
    );
    let idx = 0;
    for (const idref of spineRefs) {
      if (callbacks.signal?.aborted) throw new DOMException('Importação cancelada.', 'AbortError');
      const item = manifestItems.get(idref);
      if (!item) continue;
      const fullPath = resolveRelativeZipPath(opfPath, item.href);
      const check = sanitizeArchiveEntryPath(fullPath);
      if (!check.safe) continue;
      const entry = zip.file(check.normalized);
      if (!entry) continue;
      const cleanHtml = sanitizeDocumentHtml(await entry.async('string'));
      const text = stripHtmlToText(cleanHtml);
      if (!text) continue;

      const hMatch = cleanHtml.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i);
      const chapTitle = hMatch
        ? stripHtmlToText(hMatch[1]).slice(0, 80) || `Capítulo ${idx + 1}`
        : `Capítulo ${idx + 1}`;

      chapters.push({
        id: crypto.randomUUID(),
        workId,
        orderIndex: idx,
        volumeNumber: null,
        chapterNumber: idx + 1,
        title: chapTitle,
        htmlContent: cleanHtml,
        textContent: text,
        pageFileIds: [],
        pageCount: Math.max(1, Math.ceil(text.length / 1800)),
      });
      idx++;
      if (idx % 5 === 0) await yieldToMain();
    }
  }

  if (chapters.length === 0) {
    const htmlKeys = Object.keys(zip.files)
      .filter((k) => /\.(xhtml|html|htm)$/i.test(k) && !zip.files[k].dir)
      .sort(naturalCompare);
    for (const k of htmlKeys) {
      const cleanHtml = sanitizeDocumentHtml(await zip.file(k)!.async('string'));
      const text = stripHtmlToText(cleanHtml);
      if (!text) continue;
      chapters.push({
        id: crypto.randomUUID(),
        workId,
        orderIndex: chapters.length,
        volumeNumber: null,
        chapterNumber: chapters.length + 1,
        title: `Seção ${chapters.length + 1}`,
        htmlContent: cleanHtml,
        textContent: text,
        pageFileIds: [],
        pageCount: Math.max(1, Math.ceil(text.length / 1800)),
      });
    }
  }

  if (chapters.length === 0) throw new Error('Nenhum conteúdo legível encontrado neste EPUB.');

  await dbRepo.saveChapters(chapters);
  const totalPages = chapters.reduce((acc, c) => acc + c.pageCount, 0);
  const work: Work = {
    id: workId,
    title,
    author,
    series,
    genre,
    tags: tags.length > 0 ? Array.from(new Set(tags)) : undefined,
    category: overrideCategory || 'Livros',
    format: 'epub',
    description: description || `Livro digital EPUB com ${chapters.length} capítulo(s).`,
    coverFileId,
    totalChapters: chapters.length,
    totalPages,
    currentChapterId: chapters[0].id,
    currentPage: 0,
    scrollOffset: 0,
    progress: 0,
    status: 'not_started',
    isFavorite: false,
    collectionIds: [],
    fileHash,
    totalBytes: file.size,
    originalFileName: file.name,
    locationLabel: 'Armazenamento local (IndexedDB)',
    lastReadAt: null,
    importedAt: Date.now(),
  };

  await dbRepo.saveWork(work);
  callbacks.onJobUpdate({
    id: jobId,
    fileName: file.name,
    format: 'EPUB',
    totalBytes: file.size,
    processedFiles: chapters.length,
    totalFilesEstimate: chapters.length,
    progress: 100,
    stage: 'EPUB importado',
    status: 'completed',
    workId: work.id,
  });
  callbacks.onWorkImported(work);
}

async function importTextOrOfficeDocument(
  file: File,
  workId: string,
  fileHash: string,
  jobId: string,
  overrideCategory: WorkCategory | undefined,
  callbacks: ImportCallbacks
): Promise<void> {
  const ext = getExtension(file.name);
  const { category, format } = inferCategoryAndFormat(file.name, overrideCategory);

  let html = '';
  let plain = '';
  let extractedMeta: ExtractedDocumentMetadata = {};
  let coverFileId: string | null = null;
  let preSplitChapters: Array<{ title: string; textContent: string; htmlContent: string }> | null = null;

  if (ext === 'docx') {
    const buffer = await file.arrayBuffer();
    const [mammothMod, zip] = await Promise.all([
      import('mammoth'),
      JSZip.loadAsync(buffer).catch(() => null),
    ]);
    const mammoth = mammothMod.default || mammothMod;
    const res = await mammoth.convertToHtml({ arrayBuffer: buffer });
    html = sanitizeDocumentHtml(res.value);
    plain = stripHtmlToText(html);
    const coreXml = await zip?.file('docProps/core.xml')?.async('string');
    if (coreXml) extractedMeta = parseDocxCoreMetadataXml(coreXml);
  } else if (ext === 'odt') {
    const zip = await JSZip.loadAsync(file);
    const contentXml = await zip.file('content.xml')?.async('string');
    if (!contentXml) throw new Error('Arquivo ODT inválido (content.xml ausente).');
    html = parseOdtXmlToHtml(contentXml);
    plain = stripHtmlToText(html);
  } else if (ext === 'fb2') {
    const xml = await file.text();
    const parsed = parseFb2Xml(xml, file.name.replace(/\.fb2$/i, ''));
    extractedMeta = parsed.meta;
    preSplitChapters = parsed.chapters;
    if (parsed.coverBase64) {
      const binStr = atob(parsed.coverBase64.base64);
      const arr = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) arr[i] = binStr.charCodeAt(i);
      const coverBlob = new Blob([arr], { type: parsed.coverBase64.mimeType });
      coverFileId = crypto.randomUUID();
      await dbRepo.saveFile({
        id: coverFileId,
        workId,
        kind: 'cover',
        name: 'cover.jpg',
        mimeType: parsed.coverBase64.mimeType,
        size: coverBlob.size,
        blob: coverBlob,
        createdAt: Date.now(),
      });
    }
  } else if (ext === 'mobi' || ext === 'azw3') {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const parsed = parseMobiBinary(bytes, file.name.replace(/\.(mobi|azw3)$/i, ''));
    extractedMeta = { title: parsed.title };
    preSplitChapters = parsed.chapters;
  } else if (ext === 'rtf') {
    plain = parseRtfToText(await file.text());
    html = plainTextToHtml(plain);
  } else {
    plain = await file.text();
    html = plainTextToHtml(plain);
  }

  const sections =
    preSplitChapters ||
    (ext === 'txt' || ext === 'md' || ext === 'rtf'
      ? splitTextIntoChapters(plain, file.name.replace(/\.[a-z0-9]+$/i, ''))
      : [{ title: extractedMeta.title || file.name.replace(/\.[a-z0-9]+$/i, ''), textContent: plain, htmlContent: html }]);

  if (sections.length === 0 || !sections.some((s) => s.textContent.trim())) {
    throw new Error('Não foi possível extrair texto legível deste documento.');
  }

  const chapters: Chapter[] = sections.map((sec, idx) => ({
    id: crypto.randomUUID(),
    workId,
    orderIndex: idx,
    volumeNumber: null,
    chapterNumber: idx + 1,
    title: sec.title,
    textContent: sec.textContent,
    htmlContent: sec.htmlContent,
    pageFileIds: [],
    pageCount: Math.max(1, Math.ceil(sec.textContent.length / 1800)),
  }));

  await dbRepo.saveChapters(chapters);
  const totalPages = chapters.reduce((acc, c) => acc + c.pageCount, 0);
  const work: Work = {
    id: workId,
    title: extractedMeta.title || file.name.replace(/\.[a-z0-9]+$/i, '').trim(),
    author: extractedMeta.author || 'Documento local',
    genre: extractedMeta.genre,
    tags: extractedMeta.tags,
    category,
    format,
    description:
      extractedMeta.description || `${format.toUpperCase()} importado · ${chapters.length} seção(ões).`,
    coverFileId,
    totalChapters: chapters.length,
    totalPages,
    currentChapterId: chapters[0].id,
    currentPage: 0,
    scrollOffset: 0,
    progress: 0,
    status: 'not_started',
    isFavorite: false,
    collectionIds: [],
    fileHash,
    totalBytes: file.size,
    originalFileName: file.name,
    locationLabel: 'Armazenamento local (IndexedDB)',
    lastReadAt: null,
    importedAt: Date.now(),
  };

  await dbRepo.saveWork(work);
  callbacks.onJobUpdate({
    id: jobId,
    fileName: file.name,
    format: format.toUpperCase(),
    totalBytes: file.size,
    processedFiles: 1,
    totalFilesEstimate: 1,
    progress: 100,
    stage: 'Documento importado',
    status: 'completed',
    workId: work.id,
  });
  callbacks.onWorkImported(work);
}

async function importCbrRarFile(
  file: File,
  workId: string,
  fileHash: string,
  jobId: string,
  overrideCategory: WorkCategory | undefined,
  callbacks: ImportCallbacks
): Promise<void> {
  const { category, format } = inferCategoryAndFormat(file.name, overrideCategory);
  callbacks.onJobUpdate({
    id: jobId,
    fileName: file.name,
    format: format.toUpperCase(),
    totalBytes: file.size,
    processedFiles: 0,
    totalFilesEstimate: 1,
    progress: 12,
    stage: 'Carregando extrator WASM de CBR/RAR',
    status: 'running',
  });

  const [{ createExtractorFromData }, wasmRes, fileBuf] = await Promise.all([
    import('node-unrar-js'),
    fetch(`${import.meta.env.BASE_URL}unrar.wasm`),
    file.arrayBuffer(),
  ]);
  if (!wasmRes.ok) throw new Error('Falha ao carregar módulo WASM para leitura de CBR/RAR.');
  const wasmBinary = await wasmRes.arrayBuffer();
  const extractor = await createExtractorFromData({ wasmBinary, data: fileBuf });
  const extracted = extractor.extract();

  let comicMeta: ExtractedDocumentMetadata | undefined;
  const rarImages: Array<{ path: string; name: string; bytes: Uint8Array }> = [];

  for (const item of extracted.files) {
    if (item.fileHeader.flags.directory || !item.extraction) continue;
    const check = sanitizeArchiveEntryPath(item.fileHeader.name);
    if (!check.safe) continue;
    if (check.normalized.toLowerCase().endsWith('comicinfo.xml')) {
      comicMeta = parseComicInfoXml(new TextDecoder('utf-8').decode(item.extraction));
      continue;
    }
    if (IMAGE_EXTENSIONS.has(getExtension(check.normalized))) {
      rarImages.push({
        path: check.normalized,
        name: check.normalized.split('/').pop() || check.normalized,
        bytes: item.extraction,
      });
    }
  }

  if (rarImages.length === 0) throw new Error('Nenhuma imagem válida encontrada no arquivo CBR/RAR.');

  const grouped = organizeImageEntriesIntoChapters(
    rarImages.map((e) => ({ path: e.path, name: e.name, size: e.bytes.byteLength })),
    file.name
  );
  const byPath = new Map(rarImages.map((e) => [e.path, e.bytes]));
  const drafts = grouped.chapters.map((ch) => ({
    id: ch.id,
    title: ch.title,
    volumeNumber: ch.volumeNumber,
    chapterNumber: ch.chapterNumber,
    entries: ch.files.map((f) => ({
      path: f.path,
      name: f.name,
      size: f.size,
      getBlob: async () =>
        new Blob([new Uint8Array(byPath.get(f.path) || new Uint8Array())], {
          type: getMimeFromExt(f.name),
        }),
    })),
  }));

  await persistChapterDrafts(
    {
      workId,
      fileHash,
      totalBytes: file.size,
      originalFileName: file.name,
      title: comicMeta?.title || grouped.workTitle,
      category,
      format,
      extractedMeta: comicMeta,
      drafts,
    },
    jobId,
    callbacks
  );
}

export async function importSingleFile(
  file: File,
  callbacks: ImportCallbacks,
  overrideCategory?: WorkCategory
): Promise<void> {
  const jobId = crypto.randomUUID();
  const ext = getExtension(file.name);
  const { format, category } = inferCategoryAndFormat(file.name, overrideCategory);

  callbacks.onJobUpdate({
    id: jobId,
    fileName: file.name,
    format: format.toUpperCase(),
    totalBytes: file.size,
    processedFiles: 0,
    totalFilesEstimate: 1,
    progress: 2,
    stage: 'Validando assinatura e segurança do arquivo',
    status: 'running',
  });

  try {
    if (!isAllowedImportExtension(file.name)) {
      throw new Error(`Extensão não permitida ou insegura: .${ext || 'desconhecida'}`);
    }
    await checkDeviceQuota(file.size * 1.4);

    const headerBuf = new Uint8Array(await file.slice(0, 512).arrayBuffer());
    const sig = detectMagicSignature(headerBuf);

    if (ext === '7z' || sig === '7z') {
      throw new Error('Arquivos 7Z sólidos exigem conversão para ZIP/CBZ para streaming seguro.');
    }
    if (ext === 'doc') {
      throw new Error('Formato binário legado .DOC não suportado diretamente; salve como .DOCX ou .PDF.');
    }

    const fileHash = await computeFileFingerprint(file);
    const duplicate = await dbRepo.findWorkByHash(fileHash);
    if (duplicate) {
      const action = callbacks.onResolveDuplicate
        ? await callbacks.onResolveDuplicate(duplicate, file.name)
        : 'skip';
      if (action === 'skip') {
        callbacks.onJobUpdate({
          id: jobId,
          fileName: file.name,
          format: format.toUpperCase(),
          totalBytes: file.size,
          processedFiles: 0,
          totalFilesEstimate: 1,
          progress: 100,
          stage: `Duplicata ignorada de "${duplicate.title}"`,
          status: 'cancelled',
          duplicateOfTitle: duplicate.title,
        });
        return;
      }
      await dbRepo.deleteWork(duplicate.id, true);
      callbacks.onWorkReplaced?.(duplicate.id);
    }

    const workId = crypto.randomUUID();

    if (ext === 'cbr' || ext === 'rar' || sig === 'rar') {
      await importCbrRarFile(file, workId, fileHash, jobId, overrideCategory, callbacks);
      return;
    }

    if (ext === 'pdf') {
      if (sig !== 'pdf') throw new Error('Assinatura PDF (%PDF) inválida ou arquivo corrompido.');
      await importPdfFile(file, workId, fileHash, jobId, overrideCategory, callbacks);
      return;
    }

    if (ext === 'epub') {
      if (sig !== 'zip') throw new Error('Arquivo EPUB inválido ou corrompido.');
      await importEpubFile(file, workId, fileHash, jobId, overrideCategory, callbacks);
      return;
    }

    if (['docx', 'odt', 'rtf', 'txt', 'md', 'fb2', 'mobi', 'azw3'].includes(ext)) {
      await importTextOrOfficeDocument(file, workId, fileHash, jobId, overrideCategory, callbacks);
      return;
    }

    if (IMAGE_EXTENSIONS.has(ext)) {
      await persistChapterDrafts(
        {
          workId,
          fileHash,
          totalBytes: file.size,
          originalFileName: file.name,
          title: file.name.replace(/\.[a-z0-9]+$/i, ''),
          category,
          format: 'images',
          drafts: [
            {
              id: 'chap-1',
              title: 'Capítulo 1',
              volumeNumber: null,
              chapterNumber: 1,
              entries: [{ path: file.name, name: file.name, size: file.size, getBlob: async () => file }],
            },
          ],
        },
        jobId,
        callbacks
      );
      return;
    }

    if (ext === 'tar' || ext === 'gz' || ext === 'tgz') {
      const rawBytes =
        ext === 'gz' || ext === 'tgz' || sig === 'gzip'
          ? await decompressGzip(file)
          : new Uint8Array(await file.arrayBuffer());
      const tarEntries = parseTarEntries(rawBytes).filter((e) => IMAGE_EXTENSIONS.has(getExtension(e.name)));
      if (tarEntries.length === 0) throw new Error('Nenhuma imagem suportada encontrada no TAR/GZIP.');

      const grouped = organizeImageEntriesIntoChapters(
        tarEntries.map((e) => ({ path: e.name, name: e.name.split('/').pop() || e.name, size: e.bytes.byteLength })),
        file.name
      );
      const entryMap = new Map(tarEntries.map((e) => [e.name, e.bytes]));
      const drafts = grouped.chapters.map((ch) => ({
        id: ch.id,
        title: ch.title,
        volumeNumber: ch.volumeNumber,
        chapterNumber: ch.chapterNumber,
        entries: ch.files.map((f) => ({
          path: f.path,
          name: f.name,
          size: f.size,
          getBlob: async () =>
            new Blob([new Uint8Array(entryMap.get(f.path) || new Uint8Array())], {
              type: getMimeFromExt(f.name),
            }),
        })),
      }));
      await persistChapterDrafts(
        {
          workId,
          fileHash,
          totalBytes: file.size,
          originalFileName: file.name,
          title: grouped.workTitle,
          category,
          format: ext === 'tar' ? 'tar' : 'gzip',
          drafts,
        },
        jobId,
        callbacks
      );
      return;
    }

    if (ext === 'zip' || ext === 'cbz') {
      if (sig !== 'zip') throw new Error('Assinatura ZIP/CBZ inválida ou arquivo corrompido.');
      const settings = await dbRepo.getSettings();
      const maxEntryBytes = settings.storage.maxImportEntryMb * 1024 * 1024;
      const maxRatio = settings.storage.maxZipExpansionRatio;

      const zip = await JSZip.loadAsync(file);
      let comicMeta: ExtractedDocumentMetadata | undefined;
      const imageEntries: Array<{ path: string; name: string; size: number; zipObj: JSZip.JSZipObject }> = [];

      for (const [rawPath, zipObj] of Object.entries(zip.files)) {
        if (zipObj.dir) continue;
        const pathCheck = sanitizeArchiveEntryPath(rawPath);
        if (!pathCheck.safe) continue;
        if (pathCheck.normalized.toLowerCase().endsWith('comicinfo.xml')) {
          comicMeta = parseComicInfoXml(await zipObj.async('string'));
          continue;
        }
        if (!IMAGE_EXTENSIONS.has(getExtension(pathCheck.normalized))) continue;

        const internalData = (zipObj as unknown as { _data?: { compressedSize?: number; uncompressedSize?: number } })._data;
        if (internalData?.uncompressedSize) {
          const safety = validateZipBombSafety({
            compressedBytes: internalData.compressedSize || 1,
            uncompressedBytes: internalData.uncompressedSize,
            maxEntryBytes,
            maxRatio,
          });
          if (!safety.safe) throw new Error(safety.reason);
        }
        imageEntries.push({
          path: pathCheck.normalized,
          name: pathCheck.normalized.split('/').pop() || pathCheck.normalized,
          size: internalData?.uncompressedSize || 0,
          zipObj,
        });
      }

      if (imageEntries.length === 0) throw new Error('Nenhuma imagem válida encontrada no ZIP/CBZ.');

      const grouped = organizeImageEntriesIntoChapters(
        imageEntries.map((e) => ({ path: e.path, name: e.name, size: e.size })),
        file.name
      );
      const lookup = new Map(imageEntries.map((e) => [e.path, e.zipObj]));
      const drafts = grouped.chapters.map((ch) => ({
        id: ch.id,
        title: ch.title,
        volumeNumber: ch.volumeNumber,
        chapterNumber: ch.chapterNumber,
        entries: ch.files.map((f) => ({
          path: f.path,
          name: f.name,
          size: f.size,
          getBlob: async () => {
            const buf = await lookup.get(f.path)!.async('uint8array');
            if (buf.byteLength > maxEntryBytes) throw new Error(`Página ${f.name} excede o limite.`);
            return new Blob([new Uint8Array(buf)], { type: getMimeFromExt(f.name) });
          },
        })),
      }));

      const staged: StagedArchiveData = {
        workId,
        fileHash,
        totalBytes: file.size,
        originalFileName: file.name,
        title: comicMeta?.title || grouped.workTitle,
        category,
        format,
        extractedMeta: comicMeta,
        drafts,
      };

      if (grouped.hasAmbiguity) {
        stagedReviews.set(jobId, staged);
        callbacks.onJobUpdate({
          id: jobId,
          fileName: file.name,
          format: format.toUpperCase(),
          totalBytes: file.size,
          processedFiles: 0,
          totalFilesEstimate: imageEntries.length,
          progress: 20,
          stage: 'Aguardando revisão de capítulos',
          status: 'needs_review',
        });
        callbacks.onNeedsReview({
          jobId,
          title: staged.title,
          category: staged.category,
          format: staged.format,
          reason: grouped.ambiguityReason,
          chapters: drafts.map((d) => ({
            id: d.id,
            title: d.title,
            volumeNumber: d.volumeNumber,
            chapterNumber: d.chapterNumber,
            fileCount: d.entries.length,
            fileNames: d.entries.slice(0, 3).map((e) => e.name),
          })),
        });
        return;
      }

      await persistChapterDrafts(staged, jobId, callbacks);
      return;
    }

    throw new Error(`Formato .${ext} não suportado para importação.`);
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    callbacks.onJobUpdate({
      id: jobId,
      fileName: file.name,
      format: format.toUpperCase(),
      totalBytes: file.size,
      processedFiles: 0,
      totalFilesEstimate: 1,
      progress: 0,
      stage: isAbort ? 'Operação cancelada' : 'Falha na importação',
      status: isAbort ? 'cancelled' : 'error',
      errorMessage: err instanceof Error ? err.message : 'Erro inesperado durante a importação.',
    });
  }
}

export async function importFolderFiles(
  filesWithPaths: Array<{ file: File; relativePath: string }>,
  folderName: string,
  callbacks: ImportCallbacks,
  overrideCategory?: WorkCategory
): Promise<void> {
  const jobId = crypto.randomUUID();
  const imageItems = filesWithPaths.filter((item) => IMAGE_EXTENSIONS.has(getExtension(item.file.name)));
  const docItems = filesWithPaths.filter(
    (item) => !IMAGE_EXTENSIONS.has(getExtension(item.file.name)) && isAllowedImportExtension(item.file.name)
  );

  for (const doc of docItems) {
    if (callbacks.signal?.aborted) break;
    await importSingleFile(doc.file, callbacks, overrideCategory);
  }
  if (imageItems.length === 0) return;

  const totalBytes = imageItems.reduce((sum, i) => sum + i.file.size, 0);
  const { category } = inferCategoryAndFormat(folderName, overrideCategory);
  const workId = crypto.randomUUID();
  const hashInput = imageItems.map((i) => `${i.relativePath}:${i.file.size}`).sort().join('|');
  const fileHash = await sha256Hex(hashInput);

  const duplicate = await dbRepo.findWorkByHash(fileHash);
  if (duplicate) {
    const action = callbacks.onResolveDuplicate
      ? await callbacks.onResolveDuplicate(duplicate, folderName)
      : 'skip';
    if (action === 'skip') {
      callbacks.onJobUpdate({
        id: jobId,
        fileName: folderName,
        format: 'PASTA',
        totalBytes,
        processedFiles: 0,
        totalFilesEstimate: imageItems.length,
        progress: 100,
        stage: `Duplicata ignorada de "${duplicate.title}"`,
        status: 'cancelled',
        duplicateOfTitle: duplicate.title,
      });
      return;
    }
    await dbRepo.deleteWork(duplicate.id, true);
    callbacks.onWorkReplaced?.(duplicate.id);
  }

  const grouped = organizeImageEntriesIntoChapters(
    imageItems.map((i) => ({ path: i.relativePath || i.file.name, name: i.file.name, size: i.file.size })),
    folderName
  );
  const fileLookup = new Map(imageItems.map((i) => [i.relativePath || i.file.name, i.file]));
  const drafts = grouped.chapters.map((ch) => ({
    id: ch.id,
    title: ch.title,
    volumeNumber: ch.volumeNumber,
    chapterNumber: ch.chapterNumber,
    entries: ch.files.map((f) => ({
      path: f.path,
      name: f.name,
      size: f.size,
      getBlob: async () => fileLookup.get(f.path)!,
    })),
  }));

  const staged: StagedArchiveData = {
    workId,
    fileHash,
    totalBytes,
    originalFileName: folderName,
    title: grouped.workTitle,
    category: overrideCategory || (category === 'Documentos' ? 'Mangás' : category),
    format: 'images',
    drafts,
  };

  if (grouped.hasAmbiguity) {
    stagedReviews.set(jobId, staged);
    callbacks.onJobUpdate({
      id: jobId,
      fileName: folderName,
      format: 'PASTA',
      totalBytes,
      processedFiles: 0,
      totalFilesEstimate: imageItems.length,
      progress: 15,
      stage: 'Aguardando revisão de capítulos',
      status: 'needs_review',
    });
    callbacks.onNeedsReview({
      jobId,
      title: staged.title,
      category: staged.category,
      format: staged.format,
      reason: grouped.ambiguityReason,
      chapters: drafts.map((d) => ({
        id: d.id,
        title: d.title,
        volumeNumber: d.volumeNumber,
        chapterNumber: d.chapterNumber,
        fileCount: d.entries.length,
        fileNames: d.entries.slice(0, 3).map((e) => e.name),
      })),
    });
    return;
  }

  await persistChapterDrafts(staged, jobId, callbacks);
}
