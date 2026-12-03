import { sanitizeArchiveEntryPath } from './fileSecurity';

/**
 * Strips scripts, iframes, event handlers, and unsafe URLs from untrusted HTML
 * extracted from EPUB/DOCX/ODT documents before rendering.
 */
export function sanitizeDocumentHtml(rawHtml: string): string {
  // Remove script, style, iframe, object, embed, meta, link tags and their bodies
  let clean = rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<(iframe|object|embed|form|input|button|meta|link|base)[^>]*>([\s\S]*?<\/\1>)?/gi, '')
    // Strip inline event handlers like onclick="..."
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // Strip javascript: and vbscript: URLs
    .replace(/(href|src)\s*=\s*(["'])\s*(?:javascript|vbscript|data:text\/html)[^"']*\2/gi, '$1="#"');

  // Extract body contents if full HTML document
  const bodyMatch = clean.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) {
    clean = bodyMatch[1];
  }
  return clean.trim();
}

export function stripHtmlToText(html: string): string {
  return html
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr|br)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Converts basic RTF markup into clean readable paragraphs.
 */
export function parseRtfToText(rtf: string): string {
  let out = '';
  let skipGroup = 0;
  let i = 0;
  const skipDestinations = new Set([
    'fonttbl',
    'colortbl',
    'stylesheet',
    'info',
    'pict',
    'object',
    'header',
    'footer',
  ]);

  while (i < rtf.length) {
    const ch = rtf[i];
    if (ch === '{') {
      if (skipGroup > 0) {
        skipGroup++;
      } else {
        const ahead = rtf.slice(i + 1, i + 24);
        const destMatch = ahead.match(/^\\\*?\\([a-z]+)/i);
        if (destMatch && skipDestinations.has(destMatch[1].toLowerCase())) {
          skipGroup = 1;
        }
      }
      i++;
    } else if (ch === '}') {
      if (skipGroup > 0) skipGroup--;
      i++;
    } else if (skipGroup > 0) {
      i++;
    } else if (ch === '\\') {
      const next = rtf[i + 1];
      if (next === '\\' || next === '{' || next === '}') {
        out += next;
        i += 2;
      } else if (next === "'") {
        const hex = rtf.slice(i + 2, i + 4);
        const code = parseInt(hex, 16);
        if (!Number.isNaN(code)) out += String.fromCharCode(code);
        i += 4;
      } else {
        const ctrlMatch = rtf.slice(i + 1).match(/^([a-z]+)(-?\d+)?\s?/i);
        if (ctrlMatch) {
          const word = ctrlMatch[1].toLowerCase();
          if (word === 'par' || word === 'line') out += '\n';
          else if (word === 'tab') out += '  ';
          else if (word === 'u' && ctrlMatch[2]) {
            const code = parseInt(ctrlMatch[2], 10);
            if (!Number.isNaN(code) && code > 0) out += String.fromCharCode(code);
          }
          i += 1 + ctrlMatch[0].length;
        } else {
          i += 2;
        }
      }
    } else if (ch !== '\r' && ch !== '\n') {
      out += ch;
      i++;
    } else {
      i++;
    }
  }
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

export function plainTextToHtml(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/\n/g, '<br/>')}</p>`)
    .join('\n');
}

/**
 * Splits plain text into chapters if chapter headings are found; otherwise returns a single chapter.
 */
export function splitTextIntoChapters(
  text: string,
  fallbackTitle: string
): Array<{ title: string; textContent: string; htmlContent: string }> {
  const normalized = text.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const chapterHeadingRe = /^(?:cap[ií]tulo|chapter|parte|pr[oó]logo|ep[ií]logo)\s+[^\n]{0,60}$/i;

  const sections: Array<{ title: string; lines: string[] }> = [];
  let current: { title: string; lines: string[] } = { title: fallbackTitle, lines: [] };

  for (const line of lines) {
    const trimmed = line.trim();
    if (chapterHeadingRe.test(trimmed) && current.lines.join('').trim().length > 80) {
      sections.push(current);
      current = { title: trimmed, lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  if (current.lines.join('').trim().length > 0 || sections.length === 0) {
    sections.push(current);
  }

  return sections.map((sec, idx) => {
    const content = sec.lines.join('\n').trim() || normalized.trim();
    return {
      title: sec.title || `Capítulo ${idx + 1}`,
      textContent: content,
      htmlContent: plainTextToHtml(content),
    };
  });
}

/**
 * Extracts entries from a POSIX ustar TAR archive buffer.
 */
export function parseTarEntries(
  buffer: Uint8Array
): Array<{ name: string; bytes: Uint8Array }> {
  const entries: Array<{ name: string; bytes: Uint8Array }> = [];
  let offset = 0;

  while (offset + 512 <= buffer.length) {
    const header = buffer.subarray(offset, offset + 512);
    // Check for empty 512-byte EOF block
    let allZero = true;
    for (let i = 0; i < 512; i++) {
      if (header[i] !== 0) {
        allZero = false;
        break;
      }
    }
    if (allZero) break;

    const rawName = new TextDecoder().decode(header.subarray(0, 100)).replace(/\0.*$/, '');
    const sizeOctal = new TextDecoder()
      .decode(header.subarray(124, 136))
      .replace(/\0.*$/, '')
      .trim();
    const typeFlag = header[156];
    const size = parseInt(sizeOctal || '0', 8) || 0;

    offset += 512;
    const contentEnd = offset + size;
    if (contentEnd > buffer.length) break;

    // Regular file ('0' or 0)
    if ((typeFlag === 48 || typeFlag === 0) && rawName && size > 0) {
      const check = sanitizeArchiveEntryPath(rawName);
      if (check.safe) {
        entries.push({
          name: check.normalized,
          bytes: buffer.slice(offset, contentEnd),
        });
      }
    }

    const padded = Math.ceil(size / 512) * 512;
    offset += padded;
  }

  return entries;
}

/**
 * Parses OpenDocument Text (.odt) content.xml into readable HTML paragraphs and headings.
 */
export function parseOdtXmlToHtml(xml: string): string {
  const blocks: string[] = [];
  const blockRe = /<text:(h|p)[^>]*>([\s\S]*?)<\/text:\1>/gi;
  let match: RegExpExecArray | null;
  while ((match = blockRe.exec(xml)) !== null) {
    const tag = match[1].toLowerCase() === 'h' ? 'h2' : 'p';
    const inner = match[2]
      .replace(/<text:line-break\s*\/>/gi, '<br/>')
      .replace(/<[^>]+>/g, '')
      .trim();
    if (inner) {
      blocks.push(`<${tag}>${inner}</${tag}>`);
    }
  }
  return sanitizeDocumentHtml(blocks.join('\n') || '<p>Documento sem texto extraível.</p>');
}

/**
 * Resolves relative paths inside an EPUB ZIP safely.
 */
export function resolveRelativeZipPath(baseFilePath: string, relativeTarget: string): string {
  const cleanTarget = relativeTarget.split('#')[0];
  if (!cleanTarget) return '';
  const baseDir = baseFilePath.includes('/')
    ? baseFilePath.slice(0, baseFilePath.lastIndexOf('/'))
    : '';
  const combined = baseDir ? `${baseDir}/${cleanTarget}` : cleanTarget;
  const parts: string[] = [];
  for (const seg of combined.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      if (parts.length > 0) parts.pop();
    } else {
      parts.push(seg);
    }
  }
  return parts.join('/');
}

export interface ExtractedDocumentMetadata {
  title?: string;
  author?: string;
  series?: string;
  seriesNumber?: number;
  genre?: string;
  tags?: string[];
  description?: string;
  mangaReadingHint?: 'rtl' | 'ltr' | 'webtoon';
}

function readXmlTagText(xml: string, tagName: string): string | undefined {
  const esc = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = xml.match(new RegExp(`<(?:[a-z0-9_-]+:)?${esc}[^>]*>([\\s\\S]*?)<\\/(?:[a-z0-9_-]+:)?${esc}>`, 'i'));
  if (!m) return undefined;
  const cleaned = stripHtmlToText(m[1]).trim();
  return cleaned || undefined;
}

/**
 * M1: Parses ComicInfo.xml metadata commonly embedded in CBZ/CBR archives.
 */
export function parseComicInfoXml(xml: string): ExtractedDocumentMetadata {
  const title = readXmlTagText(xml, 'Title');
  const series = readXmlTagText(xml, 'Series');
  const numberRaw = readXmlTagText(xml, 'Number');
  const seriesNumber = numberRaw ? parseFloat(numberRaw.replace(',', '.')) : undefined;
  const writer = readXmlTagText(xml, 'Writer');
  const penciller = readXmlTagText(xml, 'Penciller');
  const genreRaw = readXmlTagText(xml, 'Genre');
  const tagsRaw = readXmlTagText(xml, 'Tags');
  const summary = readXmlTagText(xml, 'Summary');
  const mangaFlag = readXmlTagText(xml, 'Manga')?.toLowerCase();
  const formatFlag = readXmlTagText(xml, 'Format')?.toLowerCase();

  let mangaReadingHint: ExtractedDocumentMetadata['mangaReadingHint'];
  if (formatFlag?.includes('webtoon')) {
    mangaReadingHint = 'webtoon';
  } else if (mangaFlag === 'yesandrighttoleft' || mangaFlag === 'yes') {
    mangaReadingHint = 'rtl';
  } else if (mangaFlag === 'no') {
    mangaReadingHint = 'ltr';
  }

  const tags = [
    ...(tagsRaw ? tagsRaw.split(/[,;]/).map((t) => t.trim()) : []),
    ...(genreRaw ? genreRaw.split(/[,;]/).map((t) => t.trim()) : []),
  ].filter(Boolean);

  return {
    title,
    author: writer || penciller,
    series,
    seriesNumber: Number.isFinite(seriesNumber) ? seriesNumber : undefined,
    genre: genreRaw?.split(/[,;]/)[0]?.trim(),
    tags: tags.length > 0 ? Array.from(new Set(tags)) : undefined,
    description: summary,
    mangaReadingHint,
  };
}

/**
 * M1: Parses docProps/core.xml inside DOCX packages.
 */
export function parseDocxCoreMetadataXml(xml: string): ExtractedDocumentMetadata {
  const title = readXmlTagText(xml, 'title');
  const author = readXmlTagText(xml, 'creator');
  const description = readXmlTagText(xml, 'description');
  const subject = readXmlTagText(xml, 'subject');
  const keywords = readXmlTagText(xml, 'keywords');
  const tags = keywords
    ? keywords
        .split(/[,;]/)
        .map((t) => t.trim())
        .filter(Boolean)
    : undefined;

  return {
    title,
    author,
    description,
    genre: subject,
    tags,
  };
}

/**
 * M6: Parses FictionBook (.fb2) XML into metadata + sanitized HTML chapters.
 */
export function parseFb2Xml(xml: string, fallbackTitle: string): {
  meta: ExtractedDocumentMetadata;
  chapters: Array<{ title: string; textContent: string; htmlContent: string }>;
  coverBase64?: { mimeType: string; base64: string };
} {
  const title = readXmlTagText(xml, 'book-title') || fallbackTitle;
  const firstName = readXmlTagText(xml, 'first-name') || '';
  const lastName = readXmlTagText(xml, 'last-name') || '';
  const author = `${firstName} ${lastName}`.trim() || undefined;
  const genre = readXmlTagText(xml, 'genre');
  const annotation = readXmlTagText(xml, 'annotation');

  let coverBase64: { mimeType: string; base64: string } | undefined;
  const binMatch = xml.match(
    /<binary[^>]*id=["']([^"']+)["'][^>]*content-type=["']([^"']+)["'][^>]*>([\s\S]*?)<\/binary>/i
  );
  if (binMatch) {
    coverBase64 = {
      mimeType: binMatch[2] || 'image/jpeg',
      base64: binMatch[3].replace(/\s+/g, ''),
    };
  }

  const sections: Array<{ title: string; textContent: string; htmlContent: string }> = [];
  const bodyMatch = xml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const bodyXml = bodyMatch ? bodyMatch[1] : xml;

  const sectionRe = /<section[^>]*>([\s\S]*?)<\/section>/gi;
  let match: RegExpExecArray | null;
  while ((match = sectionRe.exec(bodyXml)) !== null) {
    const secBody = match[1];
    const secTitle = readXmlTagText(secBody, 'title') || `Capítulo ${sections.length + 1}`;
    const rawHtml = secBody
      .replace(/<title[^>]*>[\s\S]*?<\/title>/i, '')
      .replace(/<subtitle[^>]*>([\s\S]*?)<\/subtitle>/gi, '<h3>$1</h3>')
      .replace(/<empty-line\s*\/>/gi, '<hr/>')
      .replace(/<emphasis>/gi, '<em>')
      .replace(/<\/emphasis>/gi, '</em>')
      .replace(/<strong>/gi, '<strong>')
      .replace(/<\/strong>/gi, '</strong>');
    const cleanHtml = sanitizeDocumentHtml(rawHtml);
    const textContent = stripHtmlToText(cleanHtml);
    if (textContent) {
      sections.push({
        title: secTitle,
        textContent,
        htmlContent: cleanHtml,
      });
    }
  }

  if (sections.length === 0) {
    const plain = stripHtmlToText(bodyXml);
    sections.push({
      title,
      textContent: plain || 'Conteúdo FB2',
      htmlContent: plainTextToHtml(plain || 'Conteúdo FB2'),
    });
  }

  return {
    meta: { title, author, genre, description: annotation },
    chapters: sections,
    coverBase64,
  };
}

/**
 * M6: Decodes DRM-free PalmDOC / MOBI binary containers into clean HTML/chapters.
 */
function decompressPalmDoc(bytes: Uint8Array): Uint8Array {
  const out: number[] = [];
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i++];
    if (b === 0) {
      out.push(0);
    } else if (b >= 1 && b <= 8) {
      for (let j = 0; j < b && i < bytes.length; j++) {
        out.push(bytes[i++]);
      }
    } else if (b <= 0x7f) {
      out.push(b);
    } else if (b >= 0xc0) {
      out.push(0x20, b ^ 0x80);
    } else if (i < bytes.length) {
      const next = bytes[i++];
      const combined = (b << 8) | next;
      const dist = (combined >> 3) & 0x07ff;
      const len = (combined & 0x07) + 3;
      const start = out.length - dist;
      for (let j = 0; j < len; j++) {
        out.push(start + j >= 0 && start + j < out.length ? out[start + j] : 0x20);
      }
    }
  }
  return new Uint8Array(out);
}

export function parseMobiBinary(
  bytes: Uint8Array,
  fallbackTitle: string
): { title: string; chapters: Array<{ title: string; textContent: string; htmlContent: string }> } {
  if (bytes.length < 86) {
    throw new Error('Arquivo MOBI muito curto ou corrompido.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = new TextDecoder('ascii').decode(bytes.subarray(60, 68));
  if (magic !== 'BOOKMOBI' && magic !== 'TEXtREAd') {
    throw new Error('Cabeçalho PalmDOC/BOOKMOBI inválido ou protegido por DRM.');
  }

  const numRecords = view.getUint16(76, false);
  if (numRecords < 2 || 78 + numRecords * 8 > bytes.length) {
    throw new Error('Tabela de registros MOBI inválida.');
  }

  const offsets: number[] = [];
  for (let r = 0; r < numRecords; r++) {
    offsets.push(view.getUint32(78 + r * 8, false));
  }

  const rec0Start = offsets[0];
  const rec0End = offsets[1] || bytes.length;
  const rec0 = bytes.subarray(rec0Start, rec0End);
  if (rec0.length < 16) {
    throw new Error('Registro inicial MOBI inválido.');
  }
  const rec0View = new DataView(rec0.buffer, rec0.byteOffset, rec0.byteLength);
  const compression = rec0View.getUint16(0, false);
  const textRecordsCount = rec0View.getUint16(8, false);
  const encryption = rec0View.getUint16(12, false);
  if (encryption !== 0) {
    throw new Error('Arquivo MOBI protegido por DRM não pode ser aberto sem chave.');
  }
  if (compression === 17480) {
    throw new Error('Compressão HuffDIC proprietária ainda não suportada; converta para EPUB/FB2.');
  }

  const chunks: Uint8Array[] = [];
  const limit = Math.min(textRecordsCount, numRecords - 1);
  for (let r = 1; r <= limit; r++) {
    const start = offsets[r];
    const end = r + 1 < offsets.length ? offsets[r + 1] : bytes.length;
    if (end <= start || start >= bytes.length) continue;
    const rawRec = bytes.subarray(start, end);
    chunks.push(compression === 2 ? decompressPalmDoc(rawRec) : rawRec);
  }

  const totalLen = chunks.reduce((s, c) => s + c.length, 0);
  const merged = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    merged.set(c, pos);
    pos += c.length;
  }

  const decoded = new TextDecoder('utf-8', { fatal: false }).decode(merged);
  const cleanHtml = sanitizeDocumentHtml(decoded);
  const plain = stripHtmlToText(cleanHtml);
  if (!plain.trim()) {
    throw new Error('Nenhum texto extraível encontrado no arquivo MOBI.');
  }

  const chapters = splitTextIntoChapters(plain, fallbackTitle);
  return { title: fallbackTitle, chapters };
}

