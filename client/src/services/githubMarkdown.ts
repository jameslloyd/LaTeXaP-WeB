export interface MarkdownResolveContext {
  repoFullName: string;
  defaultBranch: string;
}

export type MarkdownInline =
  | { type: 'text'; value: string }
  | { type: 'code'; value: string }
  | { type: 'strong'; children: MarkdownInline[] }
  | { type: 'em'; children: MarkdownInline[] }
  | { type: 'del'; children: MarkdownInline[] }
  | { type: 'sub'; children: MarkdownInline[] }
  | { type: 'sup'; children: MarkdownInline[] }
  | { type: 'br' }
  | { type: 'link'; href: string; external: boolean; children: MarkdownInline[] }
  | { type: 'image'; src: string; alt: string; width?: number; isBadge: boolean };

export interface MarkdownListItem {
  blocks: MarkdownBlock[];
}

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; id: string; align?: 'center'; inlines: MarkdownInline[] }
  | { type: 'paragraph'; align?: 'center'; inlines: MarkdownInline[] }
  | { type: 'code'; language: string; code: string }
  | { type: 'blockquote'; blocks: MarkdownBlock[] }
  | { type: 'list'; ordered: boolean; start: number; items: MarkdownListItem[] }
  | {
      type: 'table';
      headers: MarkdownInline[][];
      alignments: Array<'left' | 'center' | 'right' | null>;
      rows: MarkdownInline[][][];
    }
  | { type: 'hr' }
  | { type: 'anchor'; id: string };

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
  mdash: '\u2014',
  ndash: '\u2013',
  middot: '\u00b7',
  bull: '\u2022',
  copy: '\u00a9',
  reg: '\u00ae',
  rarr: '\u2192',
  larr: '\u2190',
};

export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const cp = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : full;
    }
    if (entity.startsWith('#')) {
      const cp = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : full;
    }
    return NAMED_ENTITIES[entity] ?? full;
  });
}

export function slugifyHeading(rawText: string): string {
  const plain = decodeHtmlEntities(rawText)
    .replace(/<[^>]+>/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_~]/g, '')
    .trim()
    .toLowerCase();

  return plain
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function resolveGithubUrl(
  rawUrl: string,
  ctx: MarkdownResolveContext,
  kind: 'link' | 'image'
): string | null {
  const trimmed = decodeHtmlEntities(rawUrl).trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('#')) {
    return trimmed;
  }

  // Explicitly block dangerous schemes
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return null;
  }

  // Protocol-relative URLs -> enforce https
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }

  const cleanPath = trimmed.replace(/^\.?\//, '');
  const branch = encodeURIComponent(ctx.defaultBranch || 'main');

  if (kind === 'image') {
    return `https://raw.githubusercontent.com/${ctx.repoFullName}/${branch}/${cleanPath}`;
  }
  return `https://github.com/${ctx.repoFullName}/blob/${branch}/${cleanPath}`;
}

function isBadgeImageUrl(src: string): boolean {
  const lower = src.toLowerCase();
  return (
    lower.includes('img.shields.io') ||
    lower.includes('/badge.svg') ||
    lower.includes('badgen.net') ||
    lower.includes('shields.io/')
  );
}

function parseHtmlAttributes(attrText: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(attrText)) !== null) {
    const key = m[1].toLowerCase();
    const val = m[2] ?? m[3] ?? m[4] ?? '';
    attrs[key] = decodeHtmlEntities(val);
  }
  return attrs;
}

function findMatchingTagEnd(input: string, startAfterOpenTag: number, tagName: string): number {
  const lower = input.toLowerCase();
  const openToken = `<${tagName}`;
  const closeToken = `</${tagName}>`;
  let depth = 1;
  let pos = startAfterOpenTag;

  while (pos < input.length) {
    const nextOpen = lower.indexOf(openToken, pos);
    const nextClose = lower.indexOf(closeToken, pos);
    if (nextClose === -1) return -1;

    if (nextOpen !== -1 && nextOpen < nextClose) {
      const charAfter = lower[nextOpen + openToken.length];
      if (charAfter === '>' || charAfter === ' ' || charAfter === '\t' || charAfter === '\n' || charAfter === '/') {
        const gt = lower.indexOf('>', nextOpen);
        if (gt !== -1 && lower[gt - 1] !== '/') {
          depth += 1;
        }
      }
      pos = nextOpen + openToken.length;
    } else {
      depth -= 1;
      if (depth === 0) {
        return nextClose;
      }
      pos = nextClose + closeToken.length;
    }
  }
  return -1;
}

function findMatchingBracket(input: string, openIndex: number, openChar: string, closeChar: string): number {
  let depth = 0;
  for (let i = openIndex; i < input.length; i += 1) {
    if (input[i] === '\\' && i + 1 < input.length) {
      i += 1;
      continue;
    }
    if (input[i] === openChar) depth += 1;
    else if (input[i] === closeChar) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

export function parseInlineMarkdown(input: string, ctx: MarkdownResolveContext): MarkdownInline[] {
  const nodes: MarkdownInline[] = [];
  let i = 0;

  const pushText = (val: string) => {
    if (!val) return;
    const decoded = decodeHtmlEntities(val);
    const prev = nodes[nodes.length - 1];
    if (prev && prev.type === 'text') {
      prev.value += decoded;
    } else {
      nodes.push({ type: 'text', value: decoded });
    }
  };

  while (i < input.length) {
    // Escaped markdown punctuation
    if (input[i] === '\\' && i + 1 < input.length && /[\\`*_{}[\]()#+\-.!~|<>]/.test(input[i + 1])) {
      pushText(input[i + 1]);
      i += 2;
      continue;
    }

    // Explicit markdown hard line break (two trailing spaces + newline) or plain newline
    if (input[i] === '\n') {
      nodes.push({ type: 'br' });
      i += 1;
      continue;
    }

    // Inline code (`...`)
    if (input[i] === '`') {
      let ticks = 1;
      while (input[i + ticks] === '`') ticks += 1;
      const delim = '`'.repeat(ticks);
      const closeIdx = input.indexOf(delim, i + ticks);
      if (closeIdx !== -1) {
        const rawCode = input.slice(i + ticks, closeIdx).trim();
        nodes.push({ type: 'code', value: rawCode });
        i = closeIdx + ticks;
        continue;
      }
    }

    // Markdown image ![alt](url)
    if (input[i] === '!' && input[i + 1] === '[') {
      const closeBracket = findMatchingBracket(input, i + 1, '[', ']');
      if (closeBracket !== -1 && input[closeBracket + 1] === '(') {
        const closeParen = findMatchingBracket(input, closeBracket + 1, '(', ')');
        if (closeParen !== -1) {
          const alt = decodeHtmlEntities(input.slice(i + 2, closeBracket));
          const urlPart = input.slice(closeBracket + 2, closeParen).trim().split(/\s+/)[0] ?? '';
          const resolved = resolveGithubUrl(urlPart, ctx, 'image');
          if (resolved) {
            nodes.push({
              type: 'image',
              src: resolved,
              alt,
              isBadge: isBadgeImageUrl(resolved),
            });
          } else if (alt) {
            pushText(alt);
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Markdown link [label](url)
    if (input[i] === '[') {
      const closeBracket = findMatchingBracket(input, i, '[', ']');
      if (closeBracket !== -1 && input[closeBracket + 1] === '(') {
        const closeParen = findMatchingBracket(input, closeBracket + 1, '(', ')');
        if (closeParen !== -1) {
          const labelRaw = input.slice(i + 1, closeBracket);
          const urlPart = input.slice(closeBracket + 2, closeParen).trim().split(/\s+/)[0] ?? '';
          const resolved = resolveGithubUrl(urlPart, ctx, 'link');
          const children = parseInlineMarkdown(labelRaw, ctx);
          if (resolved) {
            nodes.push({
              type: 'link',
              href: resolved,
              external: !resolved.startsWith('#'),
              children,
            });
          } else {
            nodes.push(...children);
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Safe inline HTML tags (<br/>, <img .../>, <a ...>...</a>, <strong>, <b>, <em>, <i>, <code>, <sub>, <sup>)
    if (input[i] === '<') {
      const brMatch = input.slice(i).match(/^<br\s*\/?>/i);
      if (brMatch) {
        nodes.push({ type: 'br' });
        i += brMatch[0].length;
        continue;
      }

      const imgMatch = input.slice(i).match(/^<img\b([^>]*?)\/?>/i);
      if (imgMatch) {
        const attrs = parseHtmlAttributes(imgMatch[1]);
        const resolved = attrs.src ? resolveGithubUrl(attrs.src, ctx, 'image') : null;
        const widthNum = attrs.width ? Number.parseInt(attrs.width, 10) : undefined;
        if (resolved) {
          nodes.push({
            type: 'image',
            src: resolved,
            alt: attrs.alt ?? '',
            width: Number.isFinite(widthNum) ? widthNum : undefined,
            isBadge: isBadgeImageUrl(resolved),
          });
        }
        i += imgMatch[0].length;
        continue;
      }

      const openTagMatch = input.slice(i).match(/^<(a|strong|b|em|i|code|sub|sup|del|s)\b([^>]*)>/i);
      if (openTagMatch) {
        const tag = openTagMatch[1].toLowerCase();
        const attrRaw = openTagMatch[2] ?? '';
        const contentStart = i + openTagMatch[0].length;
        const closeStart = findMatchingTagEnd(input, contentStart, tag);
        if (closeStart !== -1) {
          const inner = input.slice(contentStart, closeStart);
          const closeLen = `</${tag}>`.length;
          if (tag === 'code') {
            nodes.push({ type: 'code', value: decodeHtmlEntities(inner) });
          } else if (tag === 'a') {
            const attrs = parseHtmlAttributes(attrRaw);
            const resolved = attrs.href ? resolveGithubUrl(attrs.href, ctx, 'link') : null;
            const children = parseInlineMarkdown(inner, ctx);
            if (resolved) {
              nodes.push({
                type: 'link',
                href: resolved,
                external: !resolved.startsWith('#'),
                children,
              });
            } else {
              nodes.push(...children);
            }
          } else {
            const children = parseInlineMarkdown(inner, ctx);
            if (tag === 'strong' || tag === 'b') nodes.push({ type: 'strong', children });
            else if (tag === 'em' || tag === 'i') nodes.push({ type: 'em', children });
            else if (tag === 'del' || tag === 's') nodes.push({ type: 'del', children });
            else if (tag === 'sub') nodes.push({ type: 'sub', children });
            else if (tag === 'sup') nodes.push({ type: 'sup', children });
          }
          i = closeStart + closeLen;
          continue;
        }
      }

      // Autolink <https://...>
      const autoLink = input.slice(i).match(/^<(https?:\/\/[^\s>]+)>/i);
      if (autoLink) {
        const href = autoLink[1];
        nodes.push({
          type: 'link',
          href,
          external: true,
          children: [{ type: 'text', value: href }],
        });
        i += autoLink[0].length;
        continue;
      }
    }

    // Strong (**...** or __...__)
    if (input.startsWith('**', i) || input.startsWith('__', i)) {
      const marker = input.slice(i, i + 2);
      const closeIdx = input.indexOf(marker, i + 2);
      if (closeIdx !== -1 && closeIdx > i + 2) {
        nodes.push({
          type: 'strong',
          children: parseInlineMarkdown(input.slice(i + 2, closeIdx), ctx),
        });
        i = closeIdx + 2;
        continue;
      }
    }

    // Strikethrough (~~...~~)
    if (input.startsWith('~~', i)) {
      const closeIdx = input.indexOf('~~', i + 2);
      if (closeIdx !== -1 && closeIdx > i + 2) {
        nodes.push({
          type: 'del',
          children: parseInlineMarkdown(input.slice(i + 2, closeIdx), ctx),
        });
        i = closeIdx + 2;
        continue;
      }
    }

    // Emphasis (*...*) — avoid matching bare * surrounded by spaces
    if (input[i] === '*' && input[i + 1] !== '*' && input[i + 1] !== ' ' && input[i + 1] !== undefined) {
      const closeIdx = input.indexOf('*', i + 1);
      if (closeIdx !== -1 && input[closeIdx - 1] !== ' ') {
        nodes.push({
          type: 'em',
          children: parseInlineMarkdown(input.slice(i + 1, closeIdx), ctx),
        });
        i = closeIdx + 1;
        continue;
      }
    }

    // Emphasis (_..._) only at word boundary so snake_case identifiers stay intact
    if (
      input[i] === '_' &&
      input[i + 1] !== '_' &&
      input[i + 1] !== ' ' &&
      (i === 0 || /[\s([{"']/.test(input[i - 1]))
    ) {
      const closeIdx = input.indexOf('_', i + 1);
      if (
        closeIdx !== -1 &&
        input[closeIdx - 1] !== ' ' &&
        (closeIdx + 1 === input.length || /[\s.,;:!?)\]}"']/.test(input[closeIdx + 1]))
      ) {
        nodes.push({
          type: 'em',
          children: parseInlineMarkdown(input.slice(i + 1, closeIdx), ctx),
        });
        i = closeIdx + 1;
        continue;
      }
    }

    // Plain character
    pushText(input[i]);
    i += 1;
  }

  return nodes;
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length >= 1 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()));
}

function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  return trimmed.split('|').map((c) => c.trim());
}

function parseTableAlignments(line: string): Array<'left' | 'center' | 'right' | null> {
  return splitTableRow(line).map((cell) => {
    const t = cell.trim();
    const left = t.startsWith(':');
    const right = t.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    if (left) return 'left';
    return null;
  });
}

function isBlockStart(lines: string[], idx: number): boolean {
  const line = lines[idx];
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (/^```/.test(trimmed)) return true;
  if (/^#{1,6}\s+/.test(trimmed)) return true;
  if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) return true;
  if (/^>\s?/.test(trimmed)) return true;
  if (/^<a\s+id=["'][^"']+["']\s*><\/a>$/i.test(trimmed)) return true;
  if (/^<(p|h[1-6]|div)\b/i.test(trimmed)) return true;
  if (/^(?:[-*+]\s+|\d+\.\s+)/.test(trimmed)) return true;
  if (trimmed.includes('|') && idx + 1 < lines.length && isTableSeparatorLine(lines[idx + 1])) return true;
  return false;
}

export function parseGithubMarkdown(markdown: string, ctx: MarkdownResolveContext): MarkdownBlock[] {
  const normalized = (markdown || '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const blocks: MarkdownBlock[] = [];
  const usedIds = new Map<string, number>();

  const uniqueSlug = (text: string): string => {
    const base = slugifyHeading(text) || 'section';
    const count = usedIds.get(base) ?? 0;
    usedIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Standalone HTML anchor <a id="quick-install"></a>
    const anchorMatch = trimmed.match(/^<a\s+(?:id|name)=["']([^"']+)["']\s*><\/a>$/i);
    if (anchorMatch) {
      blocks.push({ type: 'anchor', id: anchorMatch[1] });
      i += 1;
      continue;
    }

    // HTML block <p align="center">...</p> or <h1 align="center">...</h1>
    const htmlBlockOpen = trimmed.match(/^<(p|h([1-6]))\b([^>]*)>([\s\S]*)$/i);
    if (htmlBlockOpen) {
      const tag = htmlBlockOpen[1].toLowerCase();
      const headingLevel = htmlBlockOpen[2] ? (Number(htmlBlockOpen[2]) as 1 | 2 | 3 | 4 | 5 | 6) : null;
      const attrs = parseHtmlAttributes(htmlBlockOpen[3] ?? '');
      const align = attrs.align?.toLowerCase() === 'center' ? 'center' : undefined;
      const closeToken = `</${tag}>`;

      let collected = htmlBlockOpen[4] ?? '';
      let endIdx = i;
      while (!collected.toLowerCase().includes(closeToken) && endIdx + 1 < lines.length) {
        endIdx += 1;
        collected += `\n${lines[endIdx]}`;
      }

      const closePos = collected.toLowerCase().indexOf(closeToken);
      const innerRaw = closePos !== -1 ? collected.slice(0, closePos) : collected;
      // Collapse multi-line indentation inside HTML blocks while preserving <br/> tags
      const compactInner = innerRaw
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .join(' ');

      if (headingLevel) {
        blocks.push({
          type: 'heading',
          level: headingLevel,
          id: uniqueSlug(compactInner),
          align,
          inlines: parseInlineMarkdown(compactInner, ctx),
        });
      } else {
        blocks.push({
          type: 'paragraph',
          align,
          inlines: parseInlineMarkdown(compactInner, ctx),
        });
      }

      i = endIdx + 1;
      continue;
    }

    // Fenced code block ```lang
    const fenceMatch = trimmed.match(/^```([a-zA-Z0-9_+-]*)\s*$/);
    if (fenceMatch) {
      const language = fenceMatch[1] || '';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing fence
      blocks.push({
        type: 'code',
        language,
        code: codeLines.join('\n'),
      });
      continue;
    }

    // Horizontal rule
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // ATX Heading (# to ######)
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6;
      const text = headingMatch[2];
      blocks.push({
        type: 'heading',
        level,
        id: uniqueSlug(text),
        inlines: parseInlineMarkdown(text, ctx),
      });
      i += 1;
      continue;
    }

    // Blockquote (> ...)
    if (/^>\s?/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({
        type: 'blockquote',
        blocks: parseGithubMarkdown(quoteLines.join('\n'), ctx),
      });
      continue;
    }

    // GFM Table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      const headerCells = splitTableRow(trimmed).map((cell) => parseInlineMarkdown(cell, ctx));
      const alignments = parseTableAlignments(lines[i + 1]);
      const rows: MarkdownInline[][][] = [];
      i += 2;
      while (i < lines.length) {
        const rowTrimmed = lines[i].trim();
        if (!rowTrimmed || !rowTrimmed.includes('|')) break;
        rows.push(splitTableRow(rowTrimmed).map((cell) => parseInlineMarkdown(cell, ctx)));
        i += 1;
      }
      blocks.push({
        type: 'table',
        headers: headerCells,
        alignments,
        rows,
      });
      continue;
    }

    // Ordered or Unordered List (supports nested sub-lists and indented fenced code blocks)
    const listStartMatch = line.match(/^(\s*)(?:([-*+])|(\d+)\.)\s+(.*)$/);
    if (listStartMatch) {
      const baseIndent = listStartMatch[1].length;
      const ordered = Boolean(listStartMatch[3]);
      const startNum = listStartMatch[3] ? Number.parseInt(listStartMatch[3], 10) : 1;
      const items: MarkdownListItem[] = [];

      while (i < lines.length) {
        const curLine = lines[i];
        const curMatch = ordered
          ? curLine.match(/^(\s*)(\d+)\.\s+(.*)$/)
          : curLine.match(/^(\s*)([-*+])\s+(.*)$/);

        if (!curMatch || curMatch[1].length !== baseIndent) {
          break;
        }

        const itemLines: string[] = [curMatch[3]];
        const contentIndent = curMatch[1].length + (ordered ? curMatch[2].length + 2 : 2);
        i += 1;

        let inFence = false;
        while (i < lines.length) {
          const nextLine = lines[i];
          const nextTrimmed = nextLine.trim();

          if (!nextTrimmed) {
            // Blank line: check if following non-blank line is indented continuation or another item
            let lookahead = i + 1;
            while (lookahead < lines.length && !lines[lookahead].trim()) lookahead += 1;
            if (lookahead < lines.length) {
              const nextIndent = lines[lookahead].match(/^(\s*)/)?.[1].length ?? 0;
              if (nextIndent >= contentIndent) {
                itemLines.push('');
                i += 1;
                continue;
              }
            }
            break;
          }

          if (nextTrimmed.startsWith('```')) {
            const nextIndent = nextLine.match(/^(\s*)/)?.[1].length ?? 0;
            if (inFence || nextIndent > baseIndent) {
              inFence = !inFence;
              itemLines.push(nextLine.slice(Math.min(contentIndent, nextIndent)));
              i += 1;
              continue;
            }
            break;
          }

          if (inFence) {
            const nextIndent = nextLine.match(/^(\s*)/)?.[1].length ?? 0;
            itemLines.push(nextLine.slice(Math.min(contentIndent, nextIndent)));
            i += 1;
            continue;
          }

          const nextIndent = nextLine.match(/^(\s*)/)?.[1].length ?? 0;
          // Another sibling item at same indent ends this item
          if (nextIndent === baseIndent && /^(?:[-*+]\s+|\d+\.\s+)/.test(nextTrimmed)) {
            break;
          }
          // Less indented line ends the entire list
          if (nextIndent <= baseIndent) {
            break;
          }

          itemLines.push(nextLine.slice(Math.min(contentIndent, nextIndent)));
          i += 1;
        }

        items.push({
          blocks: parseGithubMarkdown(itemLines.join('\n'), ctx),
        });

        // Skip single blank lines between sibling list items
        let peek = i;
        while (peek < lines.length && !lines[peek].trim()) peek += 1;
        if (peek < lines.length) {
          const peekMatch = ordered
            ? lines[peek].match(/^(\s*)(\d+)\.\s+/)
            : lines[peek].match(/^(\s*)([-*+])\s+/);
          if (peekMatch && peekMatch[1].length === baseIndent) {
            i = peek;
          }
        }
      }

      blocks.push({
        type: 'list',
        ordered,
        start: startNum,
        items,
      });
      continue;
    }

    // Paragraph (join contiguous non-block lines; preserve explicit two-space hard line breaks)
    const paraParts: string[] = [];
    while (i < lines.length) {
      const rawLine = lines[i];
      const lineTrim = rawLine.trim();
      if (!lineTrim) break;
      if (paraParts.length > 0 && isBlockStart(lines, i)) break;
      const hasHardBreak = /  $/.test(rawLine);
      paraParts.push(lineTrim + (hasHardBreak ? '\n' : ' '));
      i += 1;
    }

    const joined = paraParts.join('').trimEnd();
    blocks.push({
      type: 'paragraph',
      inlines: parseInlineMarkdown(joined, ctx),
    });
  }

  return blocks;
}
