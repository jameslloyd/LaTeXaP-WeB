import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  autocompletion,
  completionKeymap,
  startCompletion,
  type Completion,
  type CompletionContext,
} from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import {
  HighlightStyle,
  StreamLanguage,
  bracketMatching,
  syntaxHighlighting,
} from '@codemirror/language';
import { searchKeymap } from '@codemirror/search';
import { Compartment, EditorState, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state';
import {
  Decoration,
  drawSelection,
  EditorView,
  GutterMarker,
  gutter,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type ViewUpdate,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { AlertCircle, AlertTriangle, BookOpen, Check, FileCode2, SpellCheck, Upload, Wand2 } from 'lucide-react';
import type {
  BibEntry,
  DemystifiedDiagnostic,
  EditorInsertionRequest,
  EditorThemeId,
  LaTeXDiagnostic,
  SpellingIssue,
} from '@shared/types';
import {
  computeMinimalTextDiff,
  mapOffsetThroughDiff,
  resolveBodyInsertionRange,
} from '../../services/textDiff';

function buildEditorTheme(fontFamily: string, fontSize: number) {
  return EditorView.theme({
    '&': {
      fontFamily,
      fontSize: `${fontSize}px`,
    },
    '.cm-content': {
      fontFamily,
      fontSize: `${fontSize}px`,
      caretColor: 'var(--editor-cursor)',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftWidth: '2px',
      borderLeftColor: 'var(--editor-cursor)',
    },
    '.cm-gutters': {
      fontFamily,
      fontSize: `${Math.max(11, fontSize - 1)}px`,
    },
    '.cm-tooltip': {
      backgroundColor: 'var(--bg-surface)',
      color: 'var(--text-primary)',
      border: '1px solid var(--border-strong)',
      borderRadius: 'var(--radius-md)',
      boxShadow: 'var(--shadow-lg)',
    },
    '.cm-tooltip.cm-tooltip-autocomplete > ul': {
      backgroundColor: 'var(--bg-surface)',
      color: 'var(--text-primary)',
      fontFamily: 'var(--font-mono)',
      fontSize: '12.5px',
      maxHeight: '260px',
      padding: '4px',
    },
    '.cm-tooltip-autocomplete > ul > li': {
      color: 'var(--text-primary)',
      padding: '4px 8px',
      borderRadius: 'var(--radius-xs)',
    },
    '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
      backgroundColor: 'var(--accent-solid)',
      color: 'var(--accent-solid-text)',
    },
    '.cm-completionLabel': {
      color: 'inherit',
      fontWeight: '600',
    },
    '.cm-completionMatchedText': {
      color: 'var(--accent-text)',
      textDecoration: 'underline',
      fontWeight: '700',
    },
    '.cm-completionDetail': {
      color: 'var(--text-muted)',
      fontFamily: 'var(--font-sans)',
      fontSize: '11.5px',
      marginLeft: '10px',
      fontStyle: 'normal',
    },
    '.cm-tooltip-autocomplete > ul > li[aria-selected] .cm-completionDetail, .cm-tooltip-autocomplete > ul > li[aria-selected] .cm-completionMatchedText, .cm-tooltip-autocomplete > ul > li[aria-selected] .cm-completionIcon': {
      color: 'var(--accent-solid-text)',
    },
    '.cm-completionInfo': {
      backgroundColor: 'var(--bg-surface-elevated)',
      color: 'var(--text-primary)',
      border: '1px solid var(--border-strong)',
      borderRadius: 'var(--radius-md)',
      padding: '8px 10px',
      fontFamily: 'var(--font-sans)',
      fontSize: '12px',
    },
  });
}

interface LaTeXStreamState {
  inMath: boolean;
  inDisplayMath: boolean;
  inExpl3: boolean;
}

const latex3Language = StreamLanguage.define<LaTeXStreamState>({
  name: 'latex3',
  startState: () => ({
    inMath: false,
    inDisplayMath: false,
    inExpl3: false,
  }),
  token(stream, state) {
    if (stream.sol()) {
      // keep multiline math / expl3 state across lines
    }

    if (stream.eatSpace()) {
      return null;
    }

    // Comments
    if (stream.peek() === '%') {
      stream.skipToEnd();
      return 'comment';
    }

    // Display math $$
    if (stream.match('$$')) {
      state.inDisplayMath = !state.inDisplayMath;
      return 'string';
    }

    // Inline math $
    if (stream.peek() === '$') {
      stream.next();
      state.inMath = !state.inMath;
      return 'string';
    }

    // Macro parameters #1, ##1
    if (stream.match(/^#{1,2}[1-9]?/)) {
      return 'atom';
    }

    // Backslash commands
    if (stream.peek() === '\\') {
      stream.next();
      if (stream.match(/^ExplSyntaxOn\b/)) {
        state.inExpl3 = true;
        return 'keyword';
      }
      if (stream.match(/^ExplSyntaxOff\b/)) {
        state.inExpl3 = false;
        return 'keyword';
      }
      if (
        stream.match(
          /^(NewDocumentCommand|RenewDocumentCommand|DeclareDocumentCommand|ProvideDocumentCommand|NewDocumentEnvironment|RenewDocumentEnvironment|IfBooleanTF|IfNoValueTF|IfValueTF)\b/
        )
      ) {
        return 'definitionKeyword';
      }
      if (stream.match(/^(begin|end)\b/)) {
        return 'typeName';
      }
      if (stream.match(/^(documentclass|usepackage|title|author|date|maketitle|section|subsection|subsubsection|chapter|part|label|ref|cref|cite|parencite|textcite|autocite|footcite|bibliography|addbibresource|includegraphics)\b/)) {
        return 'keyword';
      }
      // expl3 variable or function: \l_foo_tl or \module_func:Npn
      if (stream.match(/^[lgc]_[a-zA-Z0-9_]+_[a-zA-Z]+/) || stream.match(/^[a-zA-Z]+_[a-zA-Z0-9_]+:[a-zA-Z]*/)) {
        return 'variableName.special';
      }
      if (stream.match(/^[a-zA-Z@]+/)) {
        return 'function';
      }
      stream.next();
      return 'function';
    }

    // Brackets
    if (stream.match(/^[{}\[\]()]/)) {
      return 'bracket';
    }

    // Numbers
    if (stream.match(/^[0-9]+(\.[0-9]+)?/)) {
      return 'number';
    }

    if (state.inMath || state.inDisplayMath) {
      stream.next();
      return 'string';
    }

    stream.next();
    return null;
  },
});

const latex3HighlightStyle = HighlightStyle.define([
  { tag: tags.comment, color: 'var(--tok-comment)', fontStyle: 'italic' },
  { tag: tags.keyword, color: 'var(--tok-keyword)', fontWeight: '600' },
  { tag: tags.definitionKeyword, color: 'var(--tok-xparse)', fontWeight: '600' },
  { tag: tags.special(tags.variableName), color: 'var(--tok-expl3)', fontWeight: '600' },
  { tag: tags.typeName, color: 'var(--tok-env)', fontWeight: '600' },
  { tag: tags.function(tags.variableName), color: 'var(--tok-command)' },
  { tag: tags.atom, color: 'var(--tok-param)', fontWeight: '600' },
  { tag: tags.string, color: 'var(--tok-math)' },
  { tag: tags.bracket, color: 'var(--tok-bracket)' },
  { tag: tags.number, color: 'var(--tok-number)' },
]);

const STATIC_LATEX_COMPLETIONS: Completion[] = [
  { label: '\\ExplSyntaxOn', type: 'keyword', detail: 'Enable LaTeX3 programming syntax' },
  { label: '\\ExplSyntaxOff', type: 'keyword', detail: 'Restore standard LaTeX syntax' },
  { label: '\\NewDocumentCommand', type: 'function', apply: '\\NewDocumentCommand{\\cmd}{ m }{\n  \n}', detail: 'xparse command declaration' },
  { label: '\\NewDocumentEnvironment', type: 'function', apply: '\\NewDocumentEnvironment{myenv}{ O{} }{\n  \n}{\n  \n}', detail: 'xparse environment declaration' },
  { label: '\\tl_new:N', type: 'variable', detail: 'expl3 token list variable' },
  { label: '\\tl_set:Nn', type: 'function', detail: 'expl3 set token list' },
  { label: '\\tl_use:N', type: 'function', detail: 'expl3 use token list' },
  { label: '\\int_eval:n', type: 'function', detail: 'expl3 integer arithmetic' },
  { label: '\\fp_eval:n', type: 'function', detail: 'expl3 floating-point arithmetic' },
  { label: '\\seq_set_from_clist:Nn', type: 'function', detail: 'expl3 sequence from clist' },
  { label: '\\seq_map_inline:Nn', type: 'function', detail: 'expl3 map sequence items' },
  { label: '\\section{}', type: 'keyword', apply: '\\section{}', detail: 'Document section' },
  { label: '\\subsection{}', type: 'keyword', apply: '\\subsection{}', detail: 'Document subsection' },
  { label: '\\begin{equation}', type: 'type', apply: '\\begin{equation}\n  \n\\end{equation}', detail: 'Numbered equation' },
  { label: '\\begin{align}', type: 'type', apply: '\\begin{align}\n  \n\\end{align}', detail: 'AMS aligned equations' },
  { label: '\\begin{itemize}', type: 'type', apply: '\\begin{itemize}\n  \\item \n\\end{itemize}', detail: 'Bulleted list' },
  { label: '\\begin{enumerate}', type: 'type', apply: '\\begin{enumerate}\n  \\item \n\\end{enumerate}', detail: 'Numbered list' },
  { label: '\\begin{figure}', type: 'type', apply: '\\begin{figure}[htbp]\n  \\centering\n  \\includegraphics[width=0.8\\textwidth]{figures/}\n  \\caption{}\n  \\label{fig:}\n\\end{figure}', detail: 'Floating figure' },
  { label: '\\begin{table}', type: 'type', apply: '\\begin{table}[htbp]\n  \\centering\n  \\caption{}\n  \\label{tab:}\n\\end{table}', detail: 'Floating table' },
  { label: '\\usepackage{}', type: 'keyword', apply: '\\usepackage{}', detail: 'Load CTAN package' },
  { label: '\\cite{}', type: 'keyword', apply: '\\cite{}', detail: 'Citation reference' },
  { label: '\\ref{}', type: 'keyword', apply: '\\ref{}', detail: 'Cross-reference' },
  { label: '\\cref{}', type: 'keyword', apply: '\\cref{}', detail: 'Cleveref cross-reference' },
  { label: '\\label{}', type: 'keyword', apply: '\\label{}', detail: 'Anchor label' },
];

const setDecorationsEffect = StateEffect.define<{
  diagnostics: LaTeXDiagnostic[];
  spellingIssues: SpellingIssue[];
  proseSpellCheckEnabled: boolean;
  flashLine: number | null;
}>();

class DiagnosticGutterMarker extends GutterMarker {
  readonly severity: 'Error' | 'Warning' | 'Info';
  readonly tooltip: string;

  constructor(severity: 'Error' | 'Warning' | 'Info', tooltip: string) {
    super();
    this.severity = severity;
    this.tooltip = tooltip;
  }

  toDOM() {
    const span = document.createElement('span');
    span.title = this.tooltip;
    span.setAttribute('aria-label', `${this.severity}: ${this.tooltip}`);
    span.style.display = 'inline-flex';
    span.style.alignItems = 'center';
    span.style.justifyContent = 'center';
    span.style.width = '14px';
    span.style.height = '14px';
    span.style.fontSize = '10px';
    span.style.fontWeight = '700';
    span.style.borderRadius = '50%';
    if (this.severity === 'Error') {
      span.textContent = '!';
      span.style.background = '#dc2626';
      span.style.color = '#ffffff';
    } else if (this.severity === 'Warning') {
      span.textContent = '▲';
      span.style.color = '#d97706';
    } else {
      span.textContent = 'i';
      span.style.color = '#2563eb';
    }
    return span;
  }
}

class UnfocusedCaretWidget extends WidgetType {
  toDOM() {
    const span = document.createElement('span');
    span.className = 'cm-unfocused-caret';
    span.setAttribute('aria-hidden', 'true');
    return span;
  }

  ignoreEvent() {
    return true;
  }
}

const unfocusedCaretWidget = new UnfocusedCaretWidget();

const unfocusedCaretPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = this.build(view);
    }

    update(update: ViewUpdate) {
      if (update.docChanged || update.selectionSet || update.focusChanged) {
        this.decorations = this.build(update.view);
      }
    }

    private build(view: EditorView): DecorationSet {
      if (view.hasFocus) return Decoration.none;
      const head = view.state.selection.main.head;
      return Decoration.set([
        Decoration.widget({ widget: unfocusedCaretWidget, side: 1 }).range(head),
      ]);
    }
  },
  { decorations: (v) => v.decorations }
);

const lineDecorationField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    decorations = decorations.map(tr.changes);
    for (const effect of tr.effects) {
      if (effect.is(setDecorationsEffect)) {
        const { diagnostics, spellingIssues, proseSpellCheckEnabled, flashLine } = effect.value;
        const doc = tr.state.doc;
        const sortedDecos: Array<{ from: number; to: number; deco: Decoration }> = [];
        for (const diag of diagnostics) {
          if (diag.line && diag.line >= 1 && diag.line <= doc.lines) {
            const lineInfo = doc.line(diag.line);
            const cls = diag.severity === 'Error' ? 'cm-diag-error-line' : 'cm-diag-warning-line';
            sortedDecos.push({ from: lineInfo.from, to: lineInfo.from, deco: Decoration.line({ class: cls }) });
          }
        }
        if (flashLine && flashLine >= 1 && flashLine <= doc.lines) {
          const lineInfo = doc.line(flashLine);
          sortedDecos.push({ from: lineInfo.from, to: lineInfo.from, deco: Decoration.line({ class: 'cm-synctex-flash' }) });
        }
        if (proseSpellCheckEnabled) {
          for (const issue of spellingIssues) {
            if (issue.startOffset >= 0 && issue.endOffset <= doc.length && issue.startOffset < issue.endOffset) {
              sortedDecos.push({
                from: issue.startOffset,
                to: issue.endOffset,
                deco: Decoration.mark({ class: 'cm-spell-underline' }),
              });
            }
          }
        }
        sortedDecos.sort((a, b) => a.from - b.from || a.to - b.to);
        const cleanBuilder = new RangeSetBuilder<Decoration>();
        for (const item of sortedDecos) {
          cleanBuilder.add(item.from, item.to, item.deco);
        }
        return cleanBuilder.finish();
      }
    }
    return decorations;
  },
  provide: (f) => EditorView.decorations.from(f),
});

export interface LaTeXCodeEditorProps {
  activeFilePath: string;
  projectFiles: Record<string, string>;
  sourceText: string;
  isDirty?: boolean;
  editorTheme: EditorThemeId;
  editorFontFamily: string;
  editorFontSize: number;
  diagnostics: LaTeXDiagnostic[];
  demystifiedDiagnostics: DemystifiedDiagnostic[];
  bibEntries: BibEntry[];
  proseSpellCheckEnabled: boolean;
  spellingIssues: SpellingIssue[];
  studentModeHideExpl3: boolean;
  pendingInsertion: EditorInsertionRequest | null;
  pendingJumpToLine: { line: number; nonce: number } | null;
  onChangeSource: (text: string) => void;
  onChangeFile: (path: string) => void;
  onCursorLineChange: (line: number) => void;
  onConsumePendingInsertion: () => void;
  onApplySpellingSuggestion: (issue: SpellingIssue, replacement: string) => void;
  onIgnoreSpellingWord: (word: string) => void;
  onApplyFix: (diag: DemystifiedDiagnostic) => void;
  onDropFigure: (file: File) => void;
  onDropBib: (file: File) => void;
  onDropFont: (file: File) => void;
}

export const LaTeXCodeEditor: React.FC<LaTeXCodeEditorProps> = ({
  activeFilePath,
  projectFiles,
  sourceText,
  isDirty = false,
  editorTheme,
  editorFontFamily,
  editorFontSize,
  diagnostics,
  demystifiedDiagnostics,
  bibEntries,
  proseSpellCheckEnabled,
  spellingIssues,
  studentModeHideExpl3,
  pendingInsertion,
  pendingJumpToLine,
  onChangeSource,
  onChangeFile,
  onCursorLineChange,
  onConsumePendingInsertion,
  onApplySpellingSuggestion,
  onIgnoreSpellingWord,
  onApplyFix,
  onDropFigure,
  onDropBib,
  onDropFont,
}) => {
  const editorHostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const themeCompartmentRef = useRef(new Compartment());
  const sourceRef = useRef(sourceText);
  const activeFilePathRef = useRef(activeFilePath);
  const prevFilePathRef = useRef(activeFilePath);
  const isExternalSyncRef = useRef(false);
  const savedSelectionsRef = useRef<Record<string, { anchor: number; head: number; docText: string }>>({});
  const bibRef = useRef(bibEntries);
  const diagRef = useRef(diagnostics);
  const onChangeSourceRef = useRef(onChangeSource);
  const onCursorLineChangeRef = useRef(onCursorLineChange);
  const onDropFigureRef = useRef(onDropFigure);

  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [flashLine, setFlashLine] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const isEditingBib = activeFilePath.toLowerCase().endsWith('.bib');
  const effectiveDiagnostics = useMemo(
    () => (isEditingBib ? [] : diagnostics),
    [diagnostics, isEditingBib]
  );

  sourceRef.current = sourceText;
  activeFilePathRef.current = activeFilePath;
  bibRef.current = bibEntries;
  diagRef.current = effectiveDiagnostics;
  onChangeSourceRef.current = onChangeSource;
  onCursorLineChangeRef.current = onCursorLineChange;
  onDropFigureRef.current = onDropFigure;

  const editableFiles = useMemo(() => {
    const keys = Object.keys(projectFiles).filter(
      (k) => k.endsWith('.tex') || k.endsWith('.bib') || k.endsWith('.cls') || k.endsWith('.sty')
    );
    if (!keys.includes('main.tex')) keys.unshift('main.tex');
    if (!keys.includes('references.bib')) keys.push('references.bib');
    return Array.from(new Set(keys));
  }, [projectFiles]);

  const activeLineDiagnostic = useMemo(() => {
    if (isEditingBib) return null;
    return demystifiedDiagnostics.find((d) => d.line === cursorPos.line) ?? null;
  }, [cursorPos.line, demystifiedDiagnostics, isEditingBib]);

  const activeSpellingIssue = useMemo(() => {
    if (!proseSpellCheckEnabled || isEditingBib) return null;
    return spellingIssues.find((s) => s.line === cursorPos.line) ?? null;
  }, [cursorPos.line, isEditingBib, proseSpellCheckEnabled, spellingIssues]);

  // Dynamic completion source bound to latest sourceText & bibEntries
  const completionSource = useMemo(() => {
    return (context: CompletionContext) => {
      const citeMatch = context.matchBefore(/\\(?:cite|parencite|textcite|autocite|footcite)\{[^}]*/);
      if (citeMatch) {
        const prefixStart = citeMatch.from + citeMatch.text.indexOf('{') + 1;
        return {
          from: prefixStart,
          options: bibRef.current.map((entry) => ({
            label: entry.citeKey,
            type: 'variable',
            detail: `${entry.authors[0] ?? 'Author'} (${entry.year})`,
            info: entry.title,
          })),
        };
      }

      const refMatch = context.matchBefore(/\\(?:ref|cref|eqref|pageref)\{[^}]*/);
      if (refMatch) {
        const prefixStart = refMatch.from + refMatch.text.indexOf('{') + 1;
        const labels = Array.from(sourceRef.current.matchAll(/\\label\{([^}]+)\}/g)).map((m) => m[1]);
        return {
          from: prefixStart,
          options: Array.from(new Set(labels)).map((lbl) => ({
            label: lbl,
            type: 'variable',
            detail: 'Document \\label',
          })),
        };
      }

      const cmdMatch = context.matchBefore(/\\[a-zA-Z0-9_:]*/);
      if (!cmdMatch && !context.explicit) return null;

      const userMacros = Array.from(
        sourceRef.current.matchAll(/\\(?:NewDocumentCommand|newcommand)\*?\{\\([a-zA-Z0-9_]+)\}/g)
      ).map((m) => ({
        label: `\\${m[1]}`,
        type: 'function' as const,
        detail: 'Document macro',
      }));

      return {
        from: cmdMatch ? cmdMatch.from : context.pos,
        options: [...userMacros, ...STATIC_LATEX_COMPLETIONS],
      };
    };
  }, []);

  // Initialize CodeMirror 6 instance once
  useEffect(() => {
    if (!editorHostRef.current) return;

    const diagGutter = gutter({
      class: 'cm-diagnostic-gutter',
      markers: (view) => {
        const builder = new RangeSetBuilder<GutterMarker>();
        const doc = view.state.doc;
        const byLine = new Map<number, LaTeXDiagnostic>();
        for (const d of diagRef.current) {
          if (d.line && d.line >= 1 && d.line <= doc.lines && !byLine.has(d.line)) {
            byLine.set(d.line, d);
          }
        }
        const sortedLines = Array.from(byLine.keys()).sort((a, b) => a - b);
        for (const ln of sortedLines) {
          const d = byLine.get(ln)!;
          const lineInfo = doc.line(ln);
          builder.add(lineInfo.from, lineInfo.from, new DiagnosticGutterMarker(d.severity, d.message));
        }
        return builder.finish();
      },
    });

    const themeExt = themeCompartmentRef.current.of(
      buildEditorTheme(editorFontFamily, editorFontSize)
    );

    const state = EditorState.create({
      doc: sourceText,
      extensions: [
        diagGutter,
        lineNumbers(),
        drawSelection(),
        unfocusedCaretPlugin,
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        bracketMatching(),
        latex3Language,
        syntaxHighlighting(latex3HighlightStyle),
        lineDecorationField,
        autocompletion({ override: [completionSource] }),
        keymap.of([
          ...defaultKeymap,
          ...historyKeymap,
          ...searchKeymap,
          ...completionKeymap,
          indentWithTab,
          {
            key: 'Ctrl-Space',
            run: (view) => startCompletion(view),
          },
        ]),
        themeExt,
        EditorView.domEventHandlers({
          paste(event) {
            const items = event.clipboardData?.items;
            if (!items) return false;
            const imageItem = Array.from(items).find((item) => item.type.startsWith('image/'));
            if (!imageItem) return false;
            const blob = imageItem.getAsFile();
            if (!blob) return false;
            event.preventDefault();
            const now = new Date();
            const pad = (n: number) => String(n).padStart(2, '0');
            const ext = imageItem.type.includes('jpeg') ? 'jpg' : 'png';
            const fileName = `pasted-figure-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.${ext}`;
            const namedFile = new File([blob], fileName, { type: blob.type || `image/${ext}` });
            onDropFigureRef.current(namedFile);
            return true;
          },
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !isExternalSyncRef.current) {
            const nextText = update.state.doc.toString();
            onChangeSourceRef.current(nextText);
          }
          if (update.selectionSet || update.docChanged) {
            const mainSel = update.state.selection.main;
            savedSelectionsRef.current[activeFilePathRef.current] = {
              anchor: mainSel.anchor,
              head: mainSel.head,
              docText: update.state.doc.toString(),
            };
            const head = mainSel.head;
            const lineObj = update.state.doc.lineAt(head);
            const col = head - lineObj.from + 1;
            setCursorPos({ line: lineObj.number, col });
            onCursorLineChangeRef.current(lineObj.number);
          }
        }),
        EditorView.contentAttributes.of({
          'aria-label': 'LaTeX3 Source Code Editor',
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: editorHostRef.current,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Mount once; external state updates sync via effects below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync typography dynamically
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: themeCompartmentRef.current.reconfigure(
        buildEditorTheme(editorFontFamily, editorFontSize)
      ),
    });
  }, [editorFontFamily, editorFontSize]);

  // Sync external sourceText updates (e.g. file switch, preamble \usepackage insert, template load, auto-fix)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    const prevPath = prevFilePathRef.current;
    const isFileSwitch = prevPath !== activeFilePath;
    const current = view.state.doc.toString();

    if (isFileSwitch) {
      const prevSel = view.state.selection.main;
      savedSelectionsRef.current[prevPath] = {
        anchor: prevSel.anchor,
        head: prevSel.head,
        docText: current,
      };
      prevFilePathRef.current = activeFilePath;

      const saved = savedSelectionsRef.current[activeFilePath];
      const savedDiff = saved ? computeMinimalTextDiff(saved.docText, sourceText) : null;
      const clampedAnchor = saved
        ? mapOffsetThroughDiff(saved.anchor, savedDiff, sourceText.length)
        : 0;
      const clampedHead = saved
        ? mapOffsetThroughDiff(saved.head, savedDiff, sourceText.length)
        : 0;

      isExternalSyncRef.current = true;
      try {
        view.dispatch({
          ...(current !== sourceText
            ? { changes: { from: 0, to: current.length, insert: sourceText } }
            : {}),
          selection: { anchor: clampedAnchor, head: clampedHead },
        });
      } finally {
        isExternalSyncRef.current = false;
      }
      return;
    }

    const diff = computeMinimalTextDiff(current, sourceText);
    if (!diff) return;

    // Apply minimal diff and explicitly map the caret across preamble edits
    // (such as \usepackage{booktabs} inserted right before a Ribbon table/chart/figure insert).
    const prevSel = view.state.selection.main;
    const mappedAnchor = mapOffsetThroughDiff(prevSel.anchor, diff, sourceText.length);
    const mappedHead = mapOffsetThroughDiff(prevSel.head, diff, sourceText.length);

    isExternalSyncRef.current = true;
    try {
      view.dispatch({
        changes: diff,
        selection: { anchor: mappedAnchor, head: mappedHead },
      });
    } finally {
      isExternalSyncRef.current = false;
    }
  }, [activeFilePath, sourceText]);

  // Sync diagnostics, spellcheck, and SyncTeX flash decorations
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: setDecorationsEffect.of({
        diagnostics: effectiveDiagnostics,
        spellingIssues: isEditingBib ? [] : spellingIssues,
        proseSpellCheckEnabled: isEditingBib ? false : proseSpellCheckEnabled,
        flashLine,
      }),
    });
  }, [effectiveDiagnostics, flashLine, isEditingBib, proseSpellCheckEnabled, spellingIssues]);

  // Consume pending insertion at caret (keeping body-only inserts inside \begin{document}...\end{document})
  useEffect(() => {
    if (!pendingInsertion) return;
    const view = viewRef.current;
    if (!view) return;
    const sel = view.state.selection.main;
    const docText = view.state.doc.toString();
    const resolved = resolveBodyInsertionRange(docText, sel.from, sel.to, pendingInsertion.text);
    const insertedLength = resolved.insertText.length;
    const nextAnchor = Math.max(
      resolved.from,
      resolved.from + insertedLength - (pendingInsertion.cursorBacktrackOffset || 0)
    );
    view.dispatch({
      changes: { from: resolved.from, to: resolved.to, insert: resolved.insertText },
      selection: { anchor: nextAnchor },
      scrollIntoView: true,
    });
    view.focus();
    onConsumePendingInsertion();
  }, [pendingInsertion, onConsumePendingInsertion]);

  // Consume pendingJumpToLine (Outline click or Backward SyncTeX)
  useEffect(() => {
    if (!pendingJumpToLine) return;
    const view = viewRef.current;
    if (!view) return;
    const doc = view.state.doc;
    const clampedLine = Math.min(doc.lines, Math.max(1, pendingJumpToLine.line));
    const lineObj = doc.line(clampedLine);
    view.dispatch({
      selection: { anchor: lineObj.from },
      effects: EditorView.scrollIntoView(lineObj.from, { y: 'center' }),
    });
    view.focus();
    setFlashLine(clampedLine);
    setStatusMessage(`Jumped to line ${clampedLine}`);
    const timer = window.setTimeout(() => setFlashLine(null), 1200);
    return () => window.clearTimeout(timer);
  }, [pendingJumpToLine]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.bib')) {
      onDropBib(file);
    } else if (lower.endsWith('.ttf') || lower.endsWith('.otf') || lower.endsWith('.ttc')) {
      onDropFont(file);
    } else if (
      lower.endsWith('.png') ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.pdf') ||
      lower.endsWith('.svg') ||
      lower.endsWith('.webp')
    ) {
      onDropFigure(file);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {/* De-Duplicated Editor Header Bar (.tex / .bib buffer switcher synced with LaTeXaP v0.4.0) */}
      <div className="pane-header">
        <div className="pane-header__left" style={{ gap: 6 }}>
          <div role="tablist" aria-label="Editor file buffers" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            {editableFiles.map((file) => {
              const isBib = file.toLowerCase().endsWith('.bib');
              const active = file === activeFilePath;
              return (
                <button
                  key={file}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                  onClick={() => onChangeFile(file)}
                  title={`Edit ${file}`}
                >
                  {isBib ? <BookOpen size={12} aria-hidden="true" /> : <FileCode2 size={12} aria-hidden="true" />}
                  <span>
                    {file}
                    {isBib ? ` (${bibEntries.length})` : ''}
                  </span>
                </button>
              );
            })}
          </div>
          {isDirty && (
            <span className="pane-subtitle" style={{ fontWeight: 600 }}>
              • Modified
            </span>
          )}
          {!studentModeHideExpl3 && !isEditingBib && (
            <span className="pane-subtitle" aria-label="LaTeX3 expl3 syntax mode">
              • LaTeX3 / expl3
            </span>
          )}
        </div>

        <div className="pane-header__right">
          <span
            className="hint-chip"
            aria-label={`Line ${cursorPos.line}, Column ${cursorPos.col}`}
          >
            Ln {cursorPos.line}, Col {cursorPos.col}
          </span>
        </div>
      </div>

      {/* Inline Quick-Fix / Spelling Bar for active line */}
      {(activeLineDiagnostic || activeSpellingIssue) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '5px 12px',
            background: activeLineDiagnostic?.severity === 'Error' ? 'var(--danger-bg)' : 'var(--warning-bg)',
            color: activeLineDiagnostic?.severity === 'Error' ? 'var(--danger-text)' : 'var(--warning-text)',
            borderBottom: '1px solid var(--border-subtle)',
            fontSize: 12,
          }}
        >
          {activeLineDiagnostic ? (
            <>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                {activeLineDiagnostic.severity === 'Error' ? (
                  <AlertCircle size={14} aria-hidden="true" />
                ) : (
                  <AlertTriangle size={14} aria-hidden="true" />
                )}
                <strong style={{ whiteSpace: 'nowrap' }}>Line {activeLineDiagnostic.line}:</strong>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {activeLineDiagnostic.shortTitle}
                </span>
              </span>
              {activeLineDiagnostic.fixOperation && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onApplyFix(activeLineDiagnostic)}
                >
                  <Wand2 size={12} aria-hidden="true" />
                  {activeLineDiagnostic.fixButtonTitle ?? 'Apply Fix'}
                </button>
              )}
            </>
          ) : (
            activeSpellingIssue && (
              <>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <SpellCheck size={14} aria-hidden="true" />
                  <span>
                    Possible typo: <strong>{activeSpellingIssue.word}</strong>
                  </span>
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {activeSpellingIssue.suggestions.slice(0, 3).map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onApplySpellingSuggestion(activeSpellingIssue, sug)}
                    >
                      <Check size={11} aria-hidden="true" />
                      {sug}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onIgnoreSpellingWord(activeSpellingIssue.word)}
                  >
                    Ignore
                  </button>
                </div>
              </>
            )
          )}
        </div>
      )}

      {/* CodeMirror 6 Mount */}
      <div
        id="latex-code-editor-region"
        className="editor-surface-wrapper"
        data-editor-theme={editorTheme}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={handleDrop}
      >
        <div ref={editorHostRef} style={{ height: '100%' }} />
        {isDraggingOver && (
          <div className="editor-drop-overlay" role="status">
            <Upload size={26} aria-hidden="true" />
            <span>Drop image, .bib database, or .ttf/.otf font into project</span>
          </div>
        )}
      </div>

      {/* Screen-reader announcement for SyncTeX backward jump */}
      <div className="sr-only" aria-live="polite">
        {statusMessage}
      </div>
    </div>
  );
};
