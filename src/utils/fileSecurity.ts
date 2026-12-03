import type { WorkCategory, WorkFormat } from '../types/ebookfy';

export const ALLOWED_EXTENSIONS = new Set([
  'zip',
  'cbz',
  'rar',
  'cbr',
  '7z',
  'tar',
  'gz',
  'tgz',
  'pdf',
  'epub',
  'fb2',
  'mobi',
  'azw3',
  'docx',
  'doc',
  'odt',
  'rtf',
  'txt',
  'md',
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'bmp',
  'avif',
]);

export const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif']);

export const EXECUTABLE_BLOCKLIST = new Set([
  'exe',
  'bat',
  'cmd',
  'sh',
  'ps1',
  'vbs',
  'js',
  'mjs',
  'cjs',
  'msi',
  'dll',
  'so',
  'apk',
  'jar',
  'py',
  'php',
  'html',
  'htm',
  'svg',
]);

/**
 * Prevents path traversal (../, null bytes, drive prefixes, leading slashes)
 * in archive entries before processing or storing metadata.
 */
export function sanitizeArchiveEntryPath(rawPath: string): { safe: boolean; normalized: string } {
  if (!rawPath || rawPath.includes('\0')) {
    return { safe: false, normalized: '' };
  }

  const slashNormalized = rawPath.replace(/\\/g, '/').trim();
  if (/^[a-zA-Z]:/.test(slashNormalized) || slashNormalized.startsWith('/')) {
    return { safe: false, normalized: '' };
  }

  const segments = slashNormalized.split('/').filter(Boolean);
  if (segments.length === 0) {
    return { safe: false, normalized: '' };
  }

  for (const seg of segments) {
    if (seg === '..' || seg === '.') {
      return { safe: false, normalized: '' };
    }
  }

  return { safe: true, normalized: segments.join('/') };
}

export function getExtension(filename: string): string {
  const base = filename.split('/').pop() || filename;
  const idx = base.lastIndexOf('.');
  if (idx <= 0) return '';
  return base.slice(idx + 1).toLowerCase();
}

export function isAllowedImportExtension(filename: string): boolean {
  const ext = getExtension(filename);
  if (!ext) return false;
  if (EXECUTABLE_BLOCKLIST.has(ext)) return false;
  return ALLOWED_EXTENSIONS.has(ext);
}

export type MagicSignature =
  | 'zip'
  | 'pdf'
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'gif'
  | 'rar'
  | '7z'
  | 'gzip'
  | 'tar'
  | 'text'
  | 'unknown';

export function detectMagicSignature(bytes: Uint8Array): MagicSignature {
  if (bytes.length >= 4) {
    // ZIP / CBZ / EPUB / DOCX / ODT: PK\x03\x04 or PK\x05\x06
    if (bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05)) {
      return 'zip';
    }
    // PDF: %PDF
    if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
      return 'pdf';
    }
    // PNG: 89 50 4E 47
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return 'png';
    }
    // JPEG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return 'jpeg';
    }
    // GIF: GIF8
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
      return 'gif';
    }
    // RAR: Rar!
    if (bytes[0] === 0x52 && bytes[1] === 0x61 && bytes[2] === 0x72 && bytes[3] === 0x21) {
      return 'rar';
    }
    // 7z: 37 7A BC AF 27 1C
    if (
      bytes.length >= 6 &&
      bytes[0] === 0x37 &&
      bytes[1] === 0x7a &&
      bytes[2] === 0xbc &&
      bytes[3] === 0xaf &&
      bytes[4] === 0x27 &&
      bytes[5] === 0x1c
    ) {
      return '7z';
    }
    // WEBP: RIFF....WEBP
    if (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return 'webp';
    }
  }

  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    return 'gzip';
  }

  // POSIX TAR magic "ustar" at offset 257
  if (
    bytes.length >= 263 &&
    bytes[257] === 0x75 &&
    bytes[258] === 0x73 &&
    bytes[259] === 0x74 &&
    bytes[260] === 0x61 &&
    bytes[261] === 0x72
  ) {
    return 'tar';
  }

  // Heuristic UTF-8/ASCII text check (no NUL bytes in first 256 bytes)
  const sampleLen = Math.min(bytes.length, 256);
  let printable = 0;
  for (let i = 0; i < sampleLen; i++) {
    const b = bytes[i];
    if (b === 0) return 'unknown';
    if (b === 9 || b === 10 || b === 13 || (b >= 32 && b <= 126) || b >= 128) {
      printable++;
    }
  }
  if (sampleLen > 0 && printable / sampleLen > 0.9) {
    return 'text';
  }

  return 'unknown';
}

export interface ZipBombCheckInput {
  compressedBytes: number;
  uncompressedBytes: number;
  maxEntryBytes: number;
  maxRatio: number;
}

export function validateZipBombSafety(input: ZipBombCheckInput): { safe: boolean; reason?: string } {
  if (input.uncompressedBytes > input.maxEntryBytes) {
    return {
      safe: false,
      reason: `Entrada excede o limite seguro configurado (${Math.round(input.maxEntryBytes / (1024 * 1024))} MB).`,
    };
  }
  const denominator = Math.max(1, input.compressedBytes);
  const ratio = input.uncompressedBytes / denominator;
  if (input.uncompressedBytes > 10 * 1024 * 1024 && ratio > input.maxRatio) {
    return {
      safe: false,
      reason: `Taxa de compressão suspeita (${Math.round(ratio)}:1), bloqueado por proteção contra ZIP bomb.`,
    };
  }
  return { safe: true };
}

export function inferCategoryAndFormat(
  filename: string,
  hintCategory?: WorkCategory
): { format: WorkFormat; category: WorkCategory } {
  const ext = getExtension(filename);
  const lower = filename.toLowerCase();

  let format: WorkFormat = 'zip';
  if (ext === 'cbz') format = 'cbz';
  else if (ext === 'cbr') format = 'cbr';
  else if (ext === 'zip') format = 'zip';
  else if (ext === 'pdf') format = 'pdf';
  else if (ext === 'epub') format = 'epub';
  else if (ext === 'fb2') format = 'fb2';
  else if (ext === 'docx') format = 'docx';
  else if (ext === 'doc') format = 'doc';
  else if (ext === 'odt') format = 'odt';
  else if (ext === 'rtf') format = 'rtf';
  else if (ext === 'txt' || ext === 'md') format = 'txt';
  else if (ext === 'tar') format = 'tar';
  else if (ext === 'gz' || ext === 'tgz') format = 'gzip';
  else if (ext === 'rar') format = 'rar';
  else if (ext === '7z') format = '7z';
  else if (ext === 'mobi') format = 'mobi';
  else if (ext === 'azw3') format = 'azw3';
  else if (IMAGE_EXTENSIONS.has(ext)) format = 'images';

  if (hintCategory) {
    return { format, category: hintCategory };
  }

  let category: WorkCategory = 'Documentos';
  if (lower.includes('manhwa') || lower.includes('solo leveling') || lower.includes('tower')) {
    category = 'Manhwas';
  } else if (lower.includes('manhua')) {
    category = 'Manhuas';
  } else if (lower.includes('webtoon')) {
    category = 'Webtoons';
  } else if (lower.includes('hq') || lower.includes('comic') || ext === 'cbr') {
    category = 'HQs';
  } else if (ext === 'cbz' || ext === 'zip' || ext === 'rar' || IMAGE_EXTENSIONS.has(ext)) {
    category = 'Mangás';
  } else if (['epub', 'fb2', 'mobi', 'azw3', 'txt', 'md', 'rtf'].includes(ext)) {
    category = 'Livros';
  } else if (['pdf', 'docx', 'doc', 'odt'].includes(ext)) {
    category = 'Documentos';
  }

  return { format, category };
}
