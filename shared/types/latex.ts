export type DiagnosticSeverity = 'Error' | 'Warning' | 'Info';

export type EditorThemeId =
  | 'studioLight'
  | 'solarizedLight'
  | 'sepiaPaper'
  | 'studioDark'
  | 'dracula'
  | 'monokai'
  | 'nord'
  | 'solarizedDark';

export interface EditorThemeOption {
  id: EditorThemeId;
  label: string;
  isLight: boolean;
  swatchBg: string;
  swatchAccent: string;
}

export const EDITOR_THEME_OPTIONS: EditorThemeOption[] = [
  {
    id: 'studioLight',
    label: 'Studio Light',
    isLight: true,
    swatchBg: '#ffffff',
    swatchAccent: '#6b21bd',
  },
  {
    id: 'solarizedLight',
    label: 'Solarized Light',
    isLight: true,
    swatchBg: '#fdf6e3',
    swatchAccent: '#268bd2',
  },
  {
    id: 'sepiaPaper',
    label: 'Sepia Paper',
    isLight: true,
    swatchBg: '#faf4e8',
    swatchAccent: '#7a2e0e',
  },
  {
    id: 'studioDark',
    label: 'Studio Dark',
    isLight: false,
    swatchBg: '#131722',
    swatchAccent: '#4db6ac',
  },
  {
    id: 'dracula',
    label: 'Dracula',
    isLight: false,
    swatchBg: '#282a36',
    swatchAccent: '#ff79c6',
  },
  {
    id: 'monokai',
    label: 'Monokai Pro',
    isLight: false,
    swatchBg: '#272822',
    swatchAccent: '#a6e22e',
  },
  {
    id: 'nord',
    label: 'Nord',
    isLight: false,
    swatchBg: '#2e3440',
    swatchAccent: '#88c0d0',
  },
  {
    id: 'solarizedDark',
    label: 'Solarized Dark',
    isLight: false,
    swatchBg: '#002b36',
    swatchAccent: '#2aa198',
  },
];

export type PdfZoomMode = number | 'fit-width' | 'fit-page';

export interface LaTeXDiagnostic {
  id: string;
  line: number | null;
  severity: DiagnosticSeverity;
  message: string;
  rawLine: string;
}

export type CompilationState =
  | { status: 'idle' }
  | { status: 'compiling'; message: string }
  | { status: 'success'; durationMs: number; pageCount: number }
  | { status: 'failed'; errorCount: number };

export interface DocumentOutlineItem {
  id: string;
  title: string;
  level: number; // 1 = part/chapter/section, 2 = subsection/expl3/xparse/env, 3 = subsubsection
  line: number;
  badge: string;
}

export interface SyncTeXBox {
  page: number;
  inputId: number;
  file: string;
  line: number;
  xPt: number;
  yTopPt: number;
  widthPt: number;
  heightPt: number;
  depthPt?: number;
}

export interface SyncTeXData {
  inputs: Record<number, string>;
  boxes: SyncTeXBox[];
  rawText: string;
  forwardSearch(line: number, file?: string): SyncTeXBox | null;
  backwardSearch(page: number, xPt: number, yTopPt: number): { line: number; file: string } | null;
}

export interface LaTeXTemplate {
  id: string;
  title: string;
  subtitle: string;
  category: 'Academic Papers' | 'STEM & Theses' | 'LaTeX3 Core';
  badge: string;
  source: string;
  defaultBib?: string;
}

export interface LaTeXPackageInfo {
  name: string;
  category: string;
  description: string;
  defaultOptions?: string;
  isExpl3?: boolean;
}

export interface LaTeXSnippet {
  id: string;
  title: string;
  category: string;
  description: string;
  code: string;
  cursorBacktrackOffset?: number;
}

export interface ContextAdviceItem {
  id: string;
  title: string;
  detail: string;
  badge?: string;
  actionLabel?: string;
  snippet?: string;
  packageName?: string;
  packageOptions?: string;
}
