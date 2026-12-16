export interface MinimalTextDiff {
  from: number;
  to: number;
  insert: string;
}

/**
 * Computes the minimal single-range change { from, to, insert } that transforms
 * `prevText` into `nextText`. Applying minimal diffs in CodeMirror 6 preserves
 * the user's cursor selection and maps it cleanly across preamble edits
 * (e.g. \usepackage insertions) instead of resetting the caret to offset 0.
 */
export function computeMinimalTextDiff(prevText: string, nextText: string): MinimalTextDiff | null {
  if (prevText === nextText) return null;

  const minLen = Math.min(prevText.length, nextText.length);
  let prefix = 0;
  while (prefix < minLen && prevText.charCodeAt(prefix) === nextText.charCodeAt(prefix)) {
    prefix += 1;
  }

  let oldEnd = prevText.length;
  let newEnd = nextText.length;
  while (
    oldEnd > prefix &&
    newEnd > prefix &&
    prevText.charCodeAt(oldEnd - 1) === nextText.charCodeAt(newEnd - 1)
  ) {
    oldEnd -= 1;
    newEnd -= 1;
  }

  return {
    from: prefix,
    to: oldEnd,
    insert: nextText.slice(prefix, newEnd),
  };
}

/**
 * Maps a character offset in `prevText` through a minimal diff into `nextText`.
 */
export function mapOffsetThroughDiff(
  offset: number,
  diff: MinimalTextDiff | null,
  newLength: number
): number {
  if (!diff) return Math.min(newLength, Math.max(0, offset));
  let mapped = offset;
  if (offset >= diff.to) {
    mapped = offset + (diff.insert.length - (diff.to - diff.from));
  } else if (offset > diff.from) {
    mapped = diff.from + diff.insert.length;
  }
  return Math.min(newLength, Math.max(0, mapped));
}

const BODY_ONLY_INSERTION_RE =
  /^(?:\\begin\{(?:table\*?|tabularx?|longtable|figure\*?|tikzpicture|equation\*?|align\*?|pmatrix|bmatrix|vmatrix|Bmatrix|cases)\}|\\(?:section|subsection|subsubsection|cite|parencite|textcite|autocite|footcite)\b|\$\$|\\\[)/;

const BLOCK_INSERTION_RE =
  /^(?:\\begin\{(?:table\*?|tabularx?|longtable|figure\*?|tikzpicture|equation\*?|align\*?)\}|\\(?:section|subsection|subsubsection|ExplSyntaxOn)\b|\$\$|\\\[)/;

export interface ResolvedInsertion {
  from: number;
  to: number;
  insertText: string;
}

/**
 * Resolves the target offset and newline prefix for an editor insertion:
 * - Preserves the exact cursor selection when inside `\begin{document}...\end{document}`.
 * - Relocates document-body constructs (tables, charts, figures, equations, sections, citations)
 *   to just before `\end{document}` when the caret is outside the document body
 *   (e.g. Line 1 in the preamble before clicking in the editor, or after `\end{document}`).
 * - Prepends a newline when inserting a block environment mid-line.
 */
export function resolveBodyInsertionRange(
  docText: string,
  selFrom: number,
  selTo: number,
  rawText: string
): ResolvedInsertion {
  const trimmedStart = rawText.trimStart();
  const isBodyOnly = BODY_ONLY_INSERTION_RE.test(trimmedStart);
  const isBlock = BLOCK_INSERTION_RE.test(trimmedStart);

  let from = Math.min(docText.length, Math.max(0, selFrom));
  let to = Math.min(docText.length, Math.max(from, selTo));

  if (isBodyOnly) {
    const docBeginToken = '\\begin{document}';
    const docEndToken = '\\end{document}';
    const docBeginIdx = docText.indexOf(docBeginToken);
    const docEndIdx = docText.lastIndexOf(docEndToken);

    if (docBeginIdx >= 0) {
      const bodyStart = docBeginIdx + docBeginToken.length;
      const bodyEnd = docEndIdx > bodyStart ? docEndIdx : docText.length;
      if (from < bodyStart || from > bodyEnd) {
        from = bodyEnd;
        to = bodyEnd;
      }
    }
  }

  const lineStartIdx = docText.lastIndexOf('\n', Math.max(0, from - 1)) + 1;
  const lineBeforeCaret = docText.slice(lineStartIdx, from);
  const needsLeadingNewline =
    isBlock && lineBeforeCaret.trim().length > 0 && !rawText.startsWith('\n');

  const needsTrailingNewline =
    isBlock &&
    to < docText.length &&
    !rawText.endsWith('\n') &&
    docText[to] !== '\n';

  const insertText = `${needsLeadingNewline ? '\n' : ''}${rawText}${needsTrailingNewline ? '\n' : ''}`;
  return { from, to, insertText };
}
