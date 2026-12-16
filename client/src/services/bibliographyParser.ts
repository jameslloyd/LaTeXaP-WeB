import type {
  BibEntry,
  BibliographyStylePreset,
  CitationCommandStyle,
} from '@shared/types/academic.js';
import { AcademicSanitizer } from './academicToolsGenerator.js';

export function parseBibTeX(bibText: string): BibEntry[] {
  const entries: BibEntry[] = [];
  if (!bibText || !bibText.trim()) return entries;

  const entryHeaderRe = /@([a-zA-Z]+)\s*\{\s*([^,\s]+)\s*,/g;
  const matches = Array.from(bibText.matchAll(entryHeaderRe));

  for (let i = 0; i < matches.length; i += 1) {
    const m = matches[i];
    const startIdx = m.index ?? 0;
    const entryType = m[1].toLowerCase();
    const citeKey = m[2].trim();

    // Find matching closing brace for the entry
    let depth = 0;
    let endIdx = bibText.length;
    const openBraceIdx = bibText.indexOf('{', startIdx);
    for (let pos = openBraceIdx; pos < bibText.length; pos += 1) {
      if (bibText[pos] === '{') depth += 1;
      else if (bibText[pos] === '}') {
        depth -= 1;
        if (depth === 0) {
          endIdx = pos + 1;
          break;
        }
      }
    }

    const rawBibTeX = bibText.slice(startIdx, endIdx).trim();
    const body = rawBibTeX.slice(rawBibTeX.indexOf(',') + 1, -1);

    const readField = (fieldName: string): string => {
      const re = new RegExp(`(?:^|,)\\s*${fieldName}\\s*=\\s*(?:\\{([\\s\\S]*?)\\}|"([^"]*)"|(\\d+))`, 'im');
      const fm = body.match(re);
      return (fm?.[1] || fm?.[2] || fm?.[3] || '').replace(/\s+/g, ' ').trim();
    };

    const authorRaw = readField('author');
    const authors = authorRaw
      ? authorRaw.split(/\s+and\s+/i).map((a) => a.trim()).filter(Boolean)
      : [];

    entries.push({
      id: `${citeKey}-${i}`,
      citeKey,
      entryType,
      title: readField('title') || citeKey,
      authors,
      year: readField('year') || '',
      venue: readField('journal') || readField('booktitle') || readField('publisher') || undefined,
      doi: readField('doi') || undefined,
      url: readField('url') || undefined,
      isbn: readField('isbn') || undefined,
      arxivId: readField('eprint') || undefined,
      pages: readField('pages') || undefined,
      volume: readField('volume') || undefined,
      number: readField('number') || undefined,
      publisher: readField('publisher') || undefined,
      rawBibTeX,
    });
  }

  return entries;
}

export function extractDocumentLabels(
  texSource: string
): Array<{ key: string; line: number; kind: string }> {
  const results: Array<{ key: string; line: number; kind: string }> = [];
  const lines = (texSource || '').split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const lineNum = i + 1;
    for (const m of lines[i].matchAll(/\\label\{([^}]+)\}/g)) {
      const key = m[1].trim();
      const kind = key.includes(':') ? key.split(':')[0] : 'ref';
      results.push({ key, line: lineNum, kind });
    }
  }
  return results;
}

export function extractCitedKeys(texSource: string): string[] {
  const keys = new Set<string>();
  for (const m of (texSource || '').matchAll(
    /\\(?:cite|parencite|textcite|autocite|footcite)(?:\[[^\]]*\])?\{([^}]+)\}/g
  )) {
    for (const k of m[1].split(',').map((s) => s.trim()).filter(Boolean)) {
      keys.add(k);
    }
  }
  return Array.from(keys);
}

export function formatCitationCommand(
  key: string,
  style: CitationCommandStyle,
  pageLocator?: string
): string {
  const safeKey = AcademicSanitizer.sanitizeIdentifier(key, 'citation');
  const safeLocator = AcademicSanitizer.sanitizeCitationLocator(pageLocator ?? '');
  return safeLocator ? `\\${style}[${safeLocator}]{${safeKey}}` : `\\${style}{${safeKey}}`;
}

export function formatBibliographyPreview(
  entry: BibEntry,
  style: BibliographyStylePreset
): string {
  const authorsText = entry.authors.length > 0 ? entry.authors.join('; ') : 'Unknown Author';
  const year = entry.year || 'n.d.';
  if (style === 'ieee' || style === 'nature') {
    return `${authorsText}, "${entry.title}," ${entry.venue || 'Preprint'}, ${year}.`;
  }
  return `${authorsText} (${year}). ${entry.title}.${entry.venue ? ` ${entry.venue}.` : ''}`;
}

export const SUPPORTED_BIB_ENTRY_TYPES = [
  'article',
  'inproceedings',
  'book',
  'incollection',
  'phdthesis',
  'mastersthesis',
  'techreport',
  'misc',
  'online',
] as const;

export type SupportedBibEntryType = (typeof SUPPORTED_BIB_ENTRY_TYPES)[number];

export function uniqueCitationKey(base: string, existingKeys: Set<string>): string {
  const sanitized = AcademicSanitizer.sanitizeIdentifier(base, 'ref');
  if (!existingKeys.has(sanitized)) return sanitized;
  const alphabet = 'abcdefghijklmnopqrstuvwxyz';
  for (let i = 0; i < alphabet.length; i += 1) {
    const candidate = `${sanitized}${alphabet[i]}`;
    if (!existingKeys.has(candidate)) return candidate;
  }
  let suffix = 2;
  while (existingKeys.has(`${sanitized}${suffix}`)) {
    suffix += 1;
  }
  return `${sanitized}${suffix}`;
}

export interface BuildBibEntryInput {
  citeKey: string;
  entryType: string;
  title: string;
  author: string;
  year: string;
  venue?: string;
  doi?: string;
}

export function buildBibEntry(input: BuildBibEntryInput): BibEntry {
  const normalizedType = (SUPPORTED_BIB_ENTRY_TYPES as readonly string[]).includes(
    input.entryType.toLowerCase()
  )
    ? input.entryType.toLowerCase()
    : 'article';
  const safeKey = AcademicSanitizer.sanitizeIdentifier(input.citeKey, 'ref2026');
  const cleanField = (value: string) =>
    value.replace(/[\r\n]+/g, ' ').replace(/[{}]/g, '').trim();

  const title = cleanField(input.title) || 'Untitled';
  const authorRaw = cleanField(input.author);
  const year = cleanField(input.year);
  const venue = cleanField(input.venue ?? '');
  const doiOrUrl = cleanField(input.doi ?? '');

  const venueFieldName =
    normalizedType === 'inproceedings' || normalizedType === 'incollection'
      ? 'booktitle'
      : normalizedType === 'book'
        ? 'publisher'
        : normalizedType === 'phdthesis' || normalizedType === 'mastersthesis'
          ? 'school'
          : normalizedType === 'techreport'
            ? 'institution'
            : 'journal';

  const fieldLines: string[] = [];
  if (authorRaw) fieldLines.push(`  author = {${authorRaw}}`);
  fieldLines.push(`  title = {${title}}`);
  if (venue) fieldLines.push(`  ${venueFieldName} = {${venue}}`);
  if (year) fieldLines.push(`  year = {${year}}`);
  if (doiOrUrl) {
    if (/^https?:\/\//i.test(doiOrUrl)) {
      fieldLines.push(`  url = {${doiOrUrl}}`);
    } else {
      fieldLines.push(`  doi = {${doiOrUrl}}`);
    }
  }

  const rawBibTeX = `@${normalizedType}{${safeKey},\n${fieldLines.join(',\n')}\n}`;
  const authors = authorRaw
    ? authorRaw.split(/\s+and\s+/i).map((a) => a.trim()).filter(Boolean)
    : [];

  return {
    id: `${safeKey}-${Date.now()}`,
    citeKey: safeKey,
    entryType: normalizedType,
    title,
    authors,
    year,
    venue: venue || undefined,
    doi: doiOrUrl && !/^https?:\/\//i.test(doiOrUrl) ? doiOrUrl : undefined,
    url: doiOrUrl && /^https?:\/\//i.test(doiOrUrl) ? doiOrUrl : undefined,
    rawBibTeX,
  };
}

function findBibEntrySpan(bibText: string, targetKey: string): { start: number; end: number } | null {
  const entryHeaderRe = /@([a-zA-Z]+)\s*\{\s*([^,\s]+)\s*,/g;
  for (const m of bibText.matchAll(entryHeaderRe)) {
    const citeKey = m[2].trim();
    if (citeKey !== targetKey) continue;
    const startIdx = m.index ?? 0;
    const openBraceIdx = bibText.indexOf('{', startIdx);
    let depth = 0;
    let endIdx = bibText.length;
    for (let pos = openBraceIdx; pos < bibText.length; pos += 1) {
      if (bibText[pos] === '{') depth += 1;
      else if (bibText[pos] === '}') {
        depth -= 1;
        if (depth === 0) {
          endIdx = pos + 1;
          break;
        }
      }
    }
    return { start: startIdx, end: endIdx };
  }
  return null;
}

export function upsertBibEntryInText(
  bibText: string,
  entry: BibEntry,
  originalKey?: string | null
): string {
  const lookupKey = originalKey || entry.citeKey;
  const span = findBibEntrySpan(bibText, lookupKey);
  if (span) {
    const before = bibText.slice(0, span.start).replace(/\s+$/, '');
    const after = bibText.slice(span.end).replace(/^\s+/, '');
    const parts = [before, entry.rawBibTeX, after].filter((p) => p.length > 0);
    return `${parts.join('\n\n')}\n`;
  }
  const trimmed = bibText.trim();
  return trimmed ? `${trimmed}\n\n${entry.rawBibTeX}\n` : `${entry.rawBibTeX}\n`;
}

export function deleteBibEntryFromText(bibText: string, targetKey: string): string {
  const span = findBibEntrySpan(bibText, targetKey);
  if (!span) return bibText;
  const before = bibText.slice(0, span.start).replace(/\s+$/, '');
  const after = bibText.slice(span.end).replace(/^\s+/, '');
  const parts = [before, after].filter((p) => p.length > 0);
  return parts.length > 0 ? `${parts.join('\n\n')}\n` : '';
}
