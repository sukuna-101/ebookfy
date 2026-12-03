import test from 'node:test';
import assert from 'node:assert/strict';
import {
  naturalCompare,
  parseChapterMetadata,
  organizeImageEntriesIntoChapters,
} from './naturalSort';
import {
  sanitizeArchiveEntryPath,
  detectMagicSignature,
  validateZipBombSafety,
  isAllowedImportExtension,
  inferCategoryAndFormat,
} from './fileSecurity';
import {
  derivePasswordHash,
  verifyPassword,
  encryptBytesWithPassword,
  decryptBytesWithPassword,
  sha256Hex,
} from './cryptoAuth';
import {
  sanitizeDocumentHtml,
  parseRtfToText,
  splitTextIntoChapters,
} from './parsers';
import { formatBytes, formatObrasCount } from './formatters';
import {
  computeLibraryStatistics,
  parseTagsInput,
  toggleChapterCompletionList,
  findDuplicateWorkIds,
} from './libraryStats';
import type { Bookmark, HistoryEntry, Work } from '../types/ebookfy';

test('naturalCompare orders chapters numerically rather than lexicographically', () => {
  const input = ['Capítulo 10', 'Capítulo 2', 'Capítulo 1', 'Capítulo 11', 'Capítulo 3'];
  const sorted = [...input].sort(naturalCompare);
  assert.deepEqual(sorted, [
    'Capítulo 1',
    'Capítulo 2',
    'Capítulo 3',
    'Capítulo 10',
    'Capítulo 11',
  ]);
});

test('naturalCompare orders accented Portuguese titles and padded pages properly', () => {
  const pages = ['page_10.png', 'page_2.png', 'page_01.png', 'page_1.png'];
  const sorted = [...pages].sort(naturalCompare);
  assert.deepEqual(sorted, ['page_1.png', 'page_01.png', 'page_2.png', 'page_10.png']);

  assert.ok(naturalCompare('Prólogo 1', 'Capítulo 1') !== 0);
});

test('parseChapterMetadata extracts volumes, chapters, and decimal chapters', () => {
  const cap = parseChapterMetadata('Solo_Leveling_Capítulo_012');
  assert.equal(cap.chapterNumber, 12);
  assert.equal(cap.volumeNumber, null);
  assert.equal(cap.isAmbiguous, false);

  const volCap = parseChapterMetadata('Vol. 2 Ch. 15.5');
  assert.equal(volCap.volumeNumber, 2);
  assert.equal(volCap.chapterNumber, 15.5);
  assert.equal(volCap.displayTitle, 'Vol. 2 · Capítulo 15.5');
});

test('organizeImageEntriesIntoChapters groups folders, sorts numerically, and detects ambiguity', () => {
  const result = organizeImageEntriesIntoChapters(
    [
      { path: 'Solo Leveling/Capítulo 10/02.jpg', name: '02.jpg', size: 100 },
      { path: 'Solo Leveling/Capítulo 10/01.jpg', name: '01.jpg', size: 100 },
      { path: 'Solo Leveling/Capítulo 2/01.jpg', name: '01.jpg', size: 100 },
      { path: 'Solo Leveling/Capítulo 1/01.jpg', name: '01.jpg', size: 100 },
    ],
    'Solo Leveling.zip'
  );

  assert.equal(result.workTitle, 'Solo Leveling');
  assert.equal(result.hasAmbiguity, false);
  assert.deepEqual(
    result.chapters.map((c) => c.chapterNumber),
    [1, 2, 10]
  );
  assert.deepEqual(
    result.chapters[2].files.map((f) => f.name),
    ['01.jpg', '02.jpg']
  );

  const ambiguous = organizeImageEntriesIntoChapters(
    [
      { path: 'Extra/page1.png', name: 'page1.png', size: 50 },
      { path: 'Bonus/page1.png', name: 'page1.png', size: 50 },
    ],
    'Mixed.zip'
  );
  assert.equal(ambiguous.hasAmbiguity, true);
});

test('fileSecurity blocks path traversal, executables, and zip bombs', () => {
  assert.equal(sanitizeArchiveEntryPath('../../etc/passwd').safe, false);
  assert.equal(sanitizeArchiveEntryPath('/abs/path.jpg').safe, false);
  assert.equal(sanitizeArchiveEntryPath('C:\\Windows\\win.ini').safe, false);
  assert.equal(sanitizeArchiveEntryPath('Cap 01/01.png').safe, true);
  assert.equal(sanitizeArchiveEntryPath('Cap 01/01.png').normalized, 'Cap 01/01.png');

  assert.equal(isAllowedImportExtension('malware.exe'), false);
  assert.equal(isAllowedImportExtension('payload.html'), false);
  assert.equal(isAllowedImportExtension('chapter.cbz'), true);
  assert.equal(isAllowedImportExtension('book.epub'), true);

  assert.equal(detectMagicSignature(new Uint8Array([0x50, 0x4b, 0x03, 0x04])), 'zip');
  assert.equal(detectMagicSignature(new Uint8Array([0x25, 0x50, 0x44, 0x46])), 'pdf');
  assert.equal(detectMagicSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), 'png');

  const bomb = validateZipBombSafety({
    compressedBytes: 1024,
    uncompressedBytes: 50 * 1024 * 1024,
    maxEntryBytes: 500 * 1024 * 1024,
    maxRatio: 200,
  });
  assert.equal(bomb.safe, false);

  const ok = validateZipBombSafety({
    compressedBytes: 5 * 1024 * 1024,
    uncompressedBytes: 12 * 1024 * 1024,
    maxEntryBytes: 500 * 1024 * 1024,
    maxRatio: 200,
  });
  assert.equal(ok.safe, true);

  assert.equal(inferCategoryAndFormat('solo-manhwa.cbz').category, 'Manhwas');
  assert.equal(inferCategoryAndFormat('romance.epub').category, 'Livros');
});

test('cryptoAuth derives salted PBKDF2 hashes and encrypts/decrypts backup payloads', async () => {
  const { hash, salt, iterations } = await derivePasswordHash('SegredoGotico123!', undefined, 10000);
  assert.ok(hash.length > 20);
  assert.ok(salt.length > 10);
  assert.equal(await verifyPassword('SegredoGotico123!', hash, salt, iterations), true);
  assert.equal(await verifyPassword('SenhaErrada', hash, salt, iterations), false);

  const plain = new TextEncoder().encode('{"ebookfy":"backup-payload"}');
  const encrypted = await encryptBytesWithPassword(plain, 'BackupPass99');
  const decrypted = await decryptBytesWithPassword(encrypted, 'BackupPass99');
  assert.equal(new TextDecoder().decode(decrypted), '{"ebookfy":"backup-payload"}');

  await assert.rejects(() => decryptBytesWithPassword(encrypted, 'WrongPass'));

  const digest = await sha256Hex('ebookfy');
  assert.equal(digest.length, 64);
});

test('parsers sanitize XSS vectors, parse RTF, and split text into chapters', () => {
  const dirty =
    '<html><body><h1>Título</h1><script>alert(1)</script><p onclick="evil()">Texto</p><a href="javascript:alert(2)">Link</a></body></html>';
  const clean = sanitizeDocumentHtml(dirty);
  assert.equal(clean.includes('<script'), false);
  assert.equal(clean.includes('onclick'), false);
  assert.equal(clean.includes('javascript:'), false);
  assert.ok(clean.includes('<h1>Título</h1>'));

  const rtf = '{\\rtf1\\ansi{\\fonttbl\\f0 Arial;}Olá Mundo\\par Segunda linha}';
  const text = parseRtfToText(rtf);
  assert.ok(text.includes('Olá Mundo'));
  assert.ok(text.includes('Segunda linha'));

  const longBody = 'Parágrafo de introdução suficientemente longo para formar um capítulo completo na divisão automática do livro digital. '.repeat(2);
  const novel = `Prólogo\n${longBody}\nCapítulo 1\n${longBody}\nCapítulo 2\n${longBody}`;
  const chapters = splitTextIntoChapters(novel, 'Obra');
  assert.equal(chapters.length, 3);
  assert.equal(chapters[1].title, 'Capítulo 1');
  assert.equal(chapters[2].title, 'Capítulo 2');
});

test('formatters format bytes and Portuguese counts accurately', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1024), '1.0 KB');
  assert.equal(formatBytes(15 * 1024 * 1024), '15 MB');
  assert.equal(formatObrasCount(0), '0 obras');
  assert.equal(formatObrasCount(1), '1 obra');
  assert.equal(formatObrasCount(4), '4 obras');
});

test('libraryStats computes accurate zeroed and populated statistics, tags, duplicates, and chapter toggles', () => {
  const empty = computeLibraryStatistics([], [], []);
  assert.equal(empty.totalWorks, 0);
  assert.equal(empty.averageProgress, 0);
  assert.equal(empty.totalBytes, 0);
  assert.equal(empty.totalNotesAndBookmarks, 0);

  const sampleWorks: Work[] = [
    {
      id: 'w1',
      title: 'A Rainha das Sombras',
      author: 'Autora A',
      category: 'Livros',
      format: 'epub',
      description: '',
      genre: 'Dark Romance',
      tags: ['gótico', 'fantasia'],
      coverFileId: null,
      totalChapters: 10,
      totalPages: 120,
      currentChapterId: 'c1',
      currentPage: 1,
      scrollOffset: 0,
      progress: 50,
      status: 'in_progress',
      isFavorite: true,
      collectionIds: [],
      completedChapterIds: ['c1', 'c2'],
      fileHash: 'hash-1',
      totalBytes: 2048,
      originalFileName: 'rainha.epub',
      locationLabel: 'Local',
      lastReadAt: 1000,
      importedAt: 500,
    },
    {
      id: 'w2',
      title: 'A Rainha das Sombras',
      author: 'Autora A',
      category: 'Manhwas',
      format: 'cbz',
      description: '',
      coverFileId: null,
      totalChapters: 5,
      totalPages: 40,
      currentChapterId: null,
      currentPage: 0,
      scrollOffset: 0,
      progress: 100,
      status: 'completed',
      isFavorite: false,
      collectionIds: [],
      completedChapterIds: ['m1'],
      fileHash: 'hash-2',
      totalBytes: 1024,
      originalFileName: 'rainha.cbz',
      locationLabel: 'Local',
      lastReadAt: 2000,
      importedAt: 800,
    },
  ];

  const sampleBookmarks: Bookmark[] = [
    {
      id: 'b1',
      workId: 'w1',
      chapterId: 'c1',
      page: 0,
      scrollOffset: 0,
      label: 'Nota 1',
      note: 'Trecho importante',
      createdAt: 1000,
    },
  ];

  const sampleHistory: HistoryEntry[] = [
    {
      id: 'h1',
      workId: 'w1',
      workTitle: 'A Rainha das Sombras',
      chapterTitle: 'Capítulo 1',
      progress: 50,
      timestamp: 1000,
    },
  ];

  const stats = computeLibraryStatistics(sampleWorks, sampleBookmarks, sampleHistory);
  assert.equal(stats.totalWorks, 2);
  assert.equal(stats.completedWorks, 1);
  assert.equal(stats.inProgressWorks, 1);
  assert.equal(stats.favoriteWorks, 1);
  assert.equal(stats.totalChapters, 15);
  assert.equal(stats.completedChapters, 3);
  assert.equal(stats.averageProgress, 75);
  assert.equal(stats.totalBytes, 3072);
  assert.equal(stats.totalNotesAndBookmarks, 1);
  assert.equal(stats.totalHistoryEvents, 1);

  assert.deepEqual(parseTagsInput(' gótico , Fantasia, gótico ,  , romance '), [
    'gótico',
    'Fantasia',
    'romance',
  ]);

  assert.deepEqual(toggleChapterCompletionList(['c1'], 'c2'), ['c1', 'c2']);
  assert.deepEqual(toggleChapterCompletionList(['c1', 'c2'], 'c1'), ['c2']);

  const dupes = findDuplicateWorkIds(sampleWorks);
  assert.equal(dupes.has('w1'), true);
  assert.equal(dupes.has('w2'), true);
});
