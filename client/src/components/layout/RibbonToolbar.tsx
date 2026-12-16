import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  BarChart3,
  BookMarked,
  BookOpen,
  Braces,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Code2,
  Crosshair,
  Download,
  Eye,
  FileCode2,
  FilePlus2,
  FileStack,
  FolderOpen,
  FolderPlus,
  Gauge,
  GraduationCap,
  Grid,
  History,
  Home,
  ImagePlus,
  Italic,
  ListTree,
  Loader2,
  Maximize2,
  Moon,
  Package,
  Palette,
  PanelLeft,
  Play,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Sigma,
  Sparkles,
  SpellCheck,
  Sun,
  Table,
  Terminal,
  Type,
  Upload,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  EDITOR_THEME_OPTIONS,
  type AcademicDocumentStats,
  type AcademicProjectDescriptor,
  type AuthConfig,
  type AuthUser,
  type BibEntry,
  type BibliographyStylePreset,
  type CitationCommandStyle,
  type CompilationState,
  type CustomFontRecord,
  type EditorThemeId,
  type PdfZoomMode,
  type ProjectSyncState,
  type RubricTargetConfig,
  type StorageStatusInfo,
  type SubmissionExportResult,
} from '@shared/types';
import { CTAN_FONT_PRESETS, LATEX_TEMPLATES } from '../../services/latexCatalog';
import { UserMenuPopover } from '../auth/UserMenuPopover';
import { SnapshotSavePopover } from '../projects/SnapshotSavePopover';
import { CitationPickerPopover } from '../academic/CitationPickerPopover';
import { RubricTargetsPopover } from '../academic/RubricTargetsPopover';
import { EditorTypographyPopover } from '../editor/EditorTypographyPopover';
import type { SidebarTabId } from './SidebarPanel';

export type RibbonTabId = 'home' | 'insert' | 'design' | 'review' | 'view';

export interface RibbonToolbarProps {
  user: AuthUser;
  authConfig: AuthConfig | null;
  storageStatus: StorageStatusInfo | null;
  activeProject: AcademicProjectDescriptor | null;
  projectFiles: Record<string, string>;
  activeFilePath: string;
  isDirty: boolean;
  syncState: ProjectSyncState;
  compilationState: CompilationState;
  autoCompileEnabled: boolean;
  fastDraftMode: boolean;
  studioTheme: 'light' | 'dark';
  editorTheme: EditorThemeId;
  editorFontFamily: string;
  editorFontSize: number;
  customFonts: CustomFontRecord[];
  sidebarOpen: boolean;
  diagnosticsOpen: boolean;
  mobileView: 'code' | 'pdf' | 'split';
  bibEntries: BibEntry[];
  bibSearchResults: BibEntry[];
  isSearchingCitations: boolean;
  selectedCitationStyle: CitationCommandStyle;
  selectedBibliographyStyle: BibliographyStylePreset;
  isEmphAliased: boolean;
  proseSpellCheckEnabled: boolean;
  spellingIssueCount: number;
  diagnosticCount: number;
  errorCount: number;
  preflightWarningCount: number;
  academicStats: AcademicDocumentStats;
  rubricTargets: RubricTargetConfig;
  pdfAvailable: boolean;
  pdfZoomMode: PdfZoomMode;
  pdfEffectiveScale: number;
  snapshotPopoverOpen: boolean;
  citationPopoverOpen: boolean;
  onToggleSidebar: () => void;
  onOpenSidebarTab: (tab: SidebarTabId) => void;
  onToggleDiagnostics: () => void;
  onChangeMobileView: (view: 'code' | 'pdf' | 'split') => void;
  onOpenProjectsModal: (mode: 'projects' | 'storage' | 'create') => void;
  onNewBlankDocument: () => void;
  onApplyTemplate: (templateId: string) => void;
  onOpenLocalTexFile: (file: File) => Promise<void>;
  onQuickSave: () => Promise<void>;
  onSetSnapshotPopoverOpen: (open: boolean) => void;
  onSaveWithMessage: (message: string) => Promise<void>;
  onOpenHistory: () => void;
  onToggleAutoCompile: () => void;
  onToggleFastDraftMode: () => void;
  onCompileNow: () => Promise<void>;
  onForwardSync: () => void;
  onOpenVisualTools: (tab?: 'math' | 'matrix' | 'table' | 'chart') => void;
  onSetCitationPopoverOpen: (open: boolean) => void;
  onSearchCitations: (query: string) => Promise<void>;
  onLookupCitation: (id: string) => Promise<void>;
  onImportBibEntry: (entry: BibEntry) => void;
  onImportBibFile: (file: File) => Promise<void>;
  onOpenNewBibEntry: () => void;
  onOpenRawBibInEditor: () => void;
  onInsertCitation: (entry: BibEntry, style: CitationCommandStyle, locator?: string) => void;
  onOpenPaperWizard: () => void;
  onInsertSnippet: (text: string, backtrackOffset?: number) => void;
  onOpenFontManager: () => void;
  onUploadFont: (file: File) => Promise<CustomFontRecord>;
  onInsertPackage: (pkg: string, opts?: string) => void;
  onChangeBibliographyStyle: (style: BibliographyStylePreset) => void;
  onToggleEmphAlias: () => void;
  onChangeEditorTheme: (theme: EditorThemeId) => void;
  onChangeEditorTypography: (family: string, size: number) => void;
  onToggleSpellCheck: () => void;
  onUpdateRubricTargets: (targets: RubricTargetConfig) => Promise<void>;
  onToggleStudentMode: () => void;
  onOpenFigureAssistant: () => void;
  onExportPDF: () => void;
  onExportZip: (opts?: { stripComments?: boolean; anonymize?: boolean }) => Promise<SubmissionExportResult>;
  onOpenPreflight: () => void;
  onSelectEditorFile: (path: string) => void;
  onChangePdfZoom: (mode: PdfZoomMode) => void;
  onToggleStudioTheme: () => void;
  onBackToHome?: () => void;
  onSwitchDevUser: (email: string, name?: string) => Promise<void>;
  onLogout: () => Promise<void>;
}

const RIBBON_TABS: Array<{ id: RibbonTabId; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'insert', label: 'Insert', icon: Plus },
  { id: 'design', label: 'Design', icon: Palette },
  { id: 'review', label: 'Review & Sync', icon: ShieldCheck },
  { id: 'view', label: 'View', icon: Eye },
];

const BIB_STYLES: Array<{ id: BibliographyStylePreset; label: string }> = [
  { id: 'apa', label: 'APA 7th' },
  { id: 'ieee', label: 'IEEE' },
  { id: 'acm', label: 'ACM' },
  { id: 'mla', label: 'MLA' },
  { id: 'chicago', label: 'Chicago' },
  { id: 'nature', label: 'Nature' },
];

type OpenMenuId = 'new' | 'export' | 'blocks' | 'ctan-fonts' | 'bib-style' | 'rubric' | null;

export const RibbonToolbar: React.FC<RibbonToolbarProps> = ({
  user,
  authConfig,
  storageStatus,
  activeProject,
  projectFiles,
  activeFilePath,
  isDirty,
  syncState,
  compilationState,
  autoCompileEnabled,
  fastDraftMode,
  studioTheme,
  editorTheme,
  editorFontFamily,
  editorFontSize,
  customFonts,
  sidebarOpen,
  diagnosticsOpen,
  mobileView,
  bibEntries,
  bibSearchResults,
  isSearchingCitations,
  selectedCitationStyle,
  selectedBibliographyStyle,
  isEmphAliased,
  proseSpellCheckEnabled,
  spellingIssueCount,
  diagnosticCount,
  errorCount,
  preflightWarningCount,
  academicStats,
  rubricTargets,
  pdfAvailable,
  pdfZoomMode,
  pdfEffectiveScale,
  snapshotPopoverOpen,
  citationPopoverOpen,
  onToggleSidebar,
  onOpenSidebarTab,
  onToggleDiagnostics,
  onChangeMobileView,
  onOpenProjectsModal,
  onNewBlankDocument,
  onApplyTemplate,
  onOpenLocalTexFile,
  onQuickSave,
  onSetSnapshotPopoverOpen,
  onSaveWithMessage,
  onOpenHistory,
  onToggleAutoCompile,
  onToggleFastDraftMode,
  onCompileNow,
  onForwardSync,
  onOpenVisualTools,
  onSetCitationPopoverOpen,
  onSearchCitations,
  onLookupCitation,
  onImportBibEntry,
  onImportBibFile,
  onOpenNewBibEntry,
  onOpenRawBibInEditor,
  onInsertCitation,
  onOpenPaperWizard,
  onInsertSnippet,
  onOpenFontManager,
  onUploadFont,
  onInsertPackage,
  onChangeBibliographyStyle,
  onToggleEmphAlias,
  onChangeEditorTheme,
  onChangeEditorTypography,
  onToggleSpellCheck,
  onUpdateRubricTargets,
  onToggleStudentMode,
  onOpenFigureAssistant,
  onExportPDF,
  onExportZip,
  onOpenPreflight,
  onSelectEditorFile,
  onChangePdfZoom,
  onToggleStudioTheme,
  onBackToHome,
  onSwitchDevUser,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<RibbonTabId>('home');
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [openMenu, setOpenMenu] = useState<OpenMenuId>(null);
  const [stripComments, setStripComments] = useState(false);
  const [anonymizeZip, setAnonymizeZip] = useState(false);
  const [zipExporting, setZipExporting] = useState(false);

  const ribbonRef = useRef<HTMLElement | null>(null);
  const openTexInputRef = useRef<HTMLInputElement | null>(null);
  const importBibInputRef = useRef<HTMLInputElement | null>(null);
  const importFontInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onOutside = (e: MouseEvent) => {
      if (ribbonRef.current && !ribbonRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  const handleTabClick = (tab: RibbonTabId) => {
    setOpenMenu(null);
    if (activeTab === tab) {
      setCollapsed((prev) => !prev);
    } else {
      setActiveTab(tab);
      setCollapsed(false);
    }
  };

  const handleDownloadZip = async () => {
    setZipExporting(true);
    try {
      const result = await onExportZip({ stripComments, anonymize: anonymizeZip });
      const url = URL.createObjectURL(result.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = result.fileName;
      a.click();
      URL.revokeObjectURL(url);
      setOpenMenu(null);
    } finally {
      setZipExporting(false);
    }
  };

  const renderSyncPill = () => {
    if (syncState === 'saving') {
      return (
        <span className="badge badge-info">
          <Loader2 size={11} className="spin-icon" aria-hidden="true" />
          Saving...
        </span>
      );
    }
    if (syncState === 'conflict') {
      return (
        <span className="badge badge-danger">
          <AlertTriangle size={11} aria-hidden="true" />
          Sync Conflict
        </span>
      );
    }
    if (syncState === 'error') {
      return (
        <span className="badge badge-danger">
          <AlertTriangle size={11} aria-hidden="true" />
          Sync Error
        </span>
      );
    }
    if (isDirty) {
      return (
        <span className="badge badge-warning">
          <Save size={11} aria-hidden="true" />
          Unsaved
        </span>
      );
    }
    if (storageStatus?.connected === false) {
      return (
        <span className="badge badge-neutral">
          <CloudOff size={11} aria-hidden="true" />
          Offline
        </span>
      );
    }
    return (
      <span className="badge badge-success">
        <Cloud size={11} aria-hidden="true" />
        Synced
      </span>
    );
  };

  const renderCompileBadge = () => {
    if (compilationState.status === 'compiling') {
      return (
        <span className="badge badge-info" role="status">
          <Loader2 size={11} className="spin-icon" aria-hidden="true" />
          Compiling...
        </span>
      );
    }
    if (compilationState.status === 'failed') {
      return (
        <button
          type="button"
          className="badge badge-danger"
          style={{ cursor: 'pointer' }}
          onClick={onToggleDiagnostics}
        >
          <AlertTriangle size={11} aria-hidden="true" />
          {compilationState.errorCount} Error(s)
        </button>
      );
    }
    if (compilationState.status === 'success') {
      return (
        <button
          type="button"
          className="badge badge-success"
          style={{ cursor: 'pointer' }}
          onClick={onToggleDiagnostics}
          title="Client-side compilation succeeded"
        >
          <CheckCircle2 size={11} aria-hidden="true" />
          {compilationState.durationMs} ms
        </button>
      );
    }
    return <span className="badge badge-neutral">Ready</span>;
  };

  const activeThemeOpt = EDITOR_THEME_OPTIONS.find((t) => t.id === editorTheme) ?? EDITOR_THEME_OPTIONS[3];
  const bibFileName = activeProject?.bibFile || 'references.bib';
  const mainTexName = activeProject?.mainTexFile || 'main.tex';

  return (
    <header ref={ribbonRef} role="banner" className="ribbon-shell" style={{ position: 'relative' }}>
      {/* Hidden File Inputs for Ribbon Open/Import actions */}
      <input
        ref={openTexInputRef}
        type="file"
        accept=".tex,.sty,.cls"
        className="sr-only"
        aria-label="Open local TeX file"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onOpenLocalTexFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={importBibInputRef}
        type="file"
        accept=".bib"
        className="sr-only"
        aria-label="Import BibTeX file"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onImportBibFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={importFontInputRef}
        type="file"
        accept=".ttf,.otf,.ttc"
        className="sr-only"
        aria-label="Import custom font file"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onUploadFont(f);
          e.target.value = '';
        }}
      />

      {/* Ribbon Tab Strip */}
      <div className="ribbon-tab-strip">
        <div className="ribbon-tabs-left">
          <button
            type="button"
            className={`btn btn-icon btn-sm ${sidebarOpen ? 'btn-primary' : 'btn-ghost'}`}
            aria-pressed={sidebarOpen}
            aria-label="Toggle workspace sidebar"
            title="Toggle Sidebar (Mod+\)"
            onClick={onToggleSidebar}
          >
            <PanelLeft size={14} aria-hidden="true" />
          </button>

          {onBackToHome ? (
            <a
              href="/"
              className="brand-pill brand-pill--link"
              title="Back to LaTeXaP Desktop Home"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onBackToHome();
              }}
            >
              <span className="toolbar-brand__mark" style={{ width: 22, height: 22, fontSize: 10 }} aria-hidden="true">
                TeX
              </span>
              <span style={{ fontWeight: 700, fontSize: 12.5 }}>LaTeXaP</span>
              <span className="brand-ver">Web</span>
            </a>
          ) : (
            <div className="brand-pill">
              <span className="toolbar-brand__mark" style={{ width: 22, height: 22, fontSize: 10 }} aria-hidden="true">
                TeX
              </span>
              <span style={{ fontWeight: 700, fontSize: 12.5 }}>LaTeXaP</span>
              <span className="brand-ver">v0.4.0</span>
            </div>
          )}

          <nav className="ribbon-tab-list" role="tablist" aria-label="Ribbon Tabs">
            {RIBBON_TABS.map((t) => {
              const Icon = t.icon;
              const isSelected = activeTab === t.id && !collapsed;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`ribbon-tab-btn ${isSelected ? 'is-active' : ''}`}
                  title={`${t.label} Ribbon Tab (click active tab to collapse/expand)`}
                  onClick={() => handleTabClick(t.id)}
                >
                  <Icon size={12} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="ribbon-tabs-right">
          {/* Mobile View Switcher (<900px) */}
          <div className="mobile-view-switcher segmented-control" role="group" aria-label="Pane view switcher">
            <button
              type="button"
              className="segmented-control__btn"
              aria-pressed={mobileView === 'code'}
              onClick={() => onChangeMobileView('code')}
            >
              Code
            </button>
            <button
              type="button"
              className="segmented-control__btn"
              aria-pressed={mobileView === 'pdf'}
              onClick={() => onChangeMobileView('pdf')}
            >
              PDF
            </button>
            <button
              type="button"
              className="segmented-control__btn"
              aria-pressed={mobileView === 'split'}
              onClick={() => onChangeMobileView('split')}
            >
              Split
            </button>
          </div>

          <button
            type="button"
            className="btn btn-sm"
            aria-label={`Active project: ${activeProject?.displayName ?? 'None'}. Click to switch or manage projects.`}
            onClick={() => onOpenProjectsModal('projects')}
          >
            <span style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {activeProject?.displayName ?? 'Select Project'}
            </span>
            <ChevronDown size={12} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="btn btn-ghost"
            style={{ padding: '0 2px', height: 'auto' }}
            aria-label="Open workspace storage status"
            onClick={() => onOpenProjectsModal('storage')}
          >
            {renderSyncPill()}
          </button>

          {renderCompileBadge()}

          <button
            type="button"
            className="btn btn-icon btn-sm btn-ghost"
            aria-label={`Switch studio theme to ${studioTheme === 'dark' ? 'light' : 'dark'}`}
            title={`Studio Theme: ${studioTheme === 'dark' ? 'Dark' : 'Light'}`}
            onClick={onToggleStudioTheme}
          >
            {studioTheme === 'dark' ? <Sun size={13} aria-hidden="true" /> : <Moon size={13} aria-hidden="true" />}
          </button>

          <UserMenuPopover
            user={user}
            authConfig={authConfig}
            storageStatus={storageStatus}
            syncState={syncState}
            isDirty={isDirty}
            onOpenStorageModal={() => onOpenProjectsModal('storage')}
            onSwitchDevUser={onSwitchDevUser}
            onSaveAndLogout={async () => {
              await onQuickSave();
              await onLogout();
            }}
            onLogout={onLogout}
          />

          <button
            type="button"
            className="btn btn-icon btn-sm btn-ghost"
            aria-label={collapsed ? 'Expand Ribbon Bar' : 'Collapse Ribbon Bar'}
            title={collapsed ? 'Expand Ribbon Bar' : 'Collapse Ribbon Bar'}
            onClick={() => setCollapsed((c) => !c)}
          >
            {collapsed ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronUp size={14} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Collapsible Ribbon Deck */}
      {!collapsed && (
        <div className="ribbon-deck" role="toolbar" aria-label={`${activeTab} ribbon commands`}>
          {/* 1. HOME TAB */}
          {activeTab === 'home' && (
            <>
              <div className="ribbon-group">
                <div className="ribbon-group-items">
                  <div className="ribbon-dropdown-wrap">
                    <button
                      type="button"
                      className="ribbon-btn"
                      aria-expanded={openMenu === 'new'}
                      title="Create a new blank document or choose a starter template"
                      onClick={() => setOpenMenu((m) => (m === 'new' ? null : 'new'))}
                    >
                      <FilePlus2 size={16} aria-hidden="true" />
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                        New <ChevronDown size={9} aria-hidden="true" />
                      </span>
                    </button>
                    {openMenu === 'new' && (
                      <div className="ribbon-menu" role="menu">
                        <button
                          type="button"
                          className="ribbon-menu-item"
                          onClick={() => {
                            setOpenMenu(null);
                            onNewBlankDocument();
                          }}
                        >
                          <span>Minimal Blank Document</span>
                        </button>
                        <button
                          type="button"
                          className="ribbon-menu-item"
                          onClick={() => {
                            setOpenMenu(null);
                            onOpenPaperWizard();
                          }}
                        >
                          <span>Academic Paper Setup Wizard...</span>
                          <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>Mod+Shift+N</span>
                        </button>
                        <button
                          type="button"
                          className="ribbon-menu-item"
                          onClick={() => {
                            setOpenMenu(null);
                            onOpenProjectsModal('create');
                          }}
                        >
                          <span>New Cloud Project...</span>
                        </button>
                        <div className="ribbon-menu-sep" />
                        <div className="ribbon-menu-section">Starter Templates</div>
                        {LATEX_TEMPLATES.slice(0, 7).map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            className="ribbon-menu-item"
                            onClick={() => {
                              setOpenMenu(null);
                              onApplyTemplate(tpl.id);
                            }}
                          >
                            <span>{tpl.title}</span>
                            <span className="badge badge-neutral" style={{ fontSize: 9.5 }}>
                              {tpl.badge}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Open a local .tex file into the editor (Mod+O)"
                    onClick={() => openTexInputRef.current?.click()}
                  >
                    <FolderOpen size={16} aria-hidden="true" />
                    <span>Open</span>
                  </button>

                  <button
                    type="button"
                    className="ribbon-btn"
                    disabled={!activeProject}
                    title="Save & Sync Project Snapshot (Mod+S)"
                    onClick={() => void onQuickSave()}
                  >
                    {isDirty && <span className="ribbon-btn-badge" aria-label="Unsaved changes">•</span>}
                    <Save size={16} aria-hidden="true" />
                    <span>Save &amp; Sync</span>
                  </button>

                  <div className="ribbon-dropdown-wrap">
                    <button
                      type="button"
                      className="ribbon-btn"
                      aria-expanded={openMenu === 'export'}
                      title="Export Compiled PDF or Submission .zip Bundle"
                      onClick={() => setOpenMenu((m) => (m === 'export' ? null : 'export'))}
                    >
                      <Download size={16} aria-hidden="true" />
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                        Export <ChevronDown size={9} aria-hidden="true" />
                      </span>
                    </button>
                    {openMenu === 'export' && (
                      <div role="dialog" aria-label="Export options" className="ribbon-menu" style={{ width: 290, padding: 10 }}>
                        <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 8 }}>
                          Export PDF &amp; Submission Bundle
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ width: '100%', justifyContent: 'flex-start', marginBottom: 8 }}
                          disabled={!pdfAvailable}
                          onClick={() => {
                            onExportPDF();
                            setOpenMenu(null);
                          }}
                        >
                          <Download size={12} aria-hidden="true" />
                          Download Compiled PDF (Mod+Shift+E)
                        </button>
                        <div className="studio-card" style={{ marginTop: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 6 }}>
                            Submission Bundle (.zip)
                          </div>
                          {preflightWarningCount > 0 && (
                            <div style={{ fontSize: 11, color: 'var(--warning-text)', marginBottom: 6 }}>
                              {preflightWarningCount} Pre-Flight item(s) flagged.{' '}
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ padding: 0, height: 'auto', textDecoration: 'underline' }}
                                onClick={() => {
                                  setOpenMenu(null);
                                  onOpenPreflight();
                                }}
                              >
                                Review
                              </button>
                            </div>
                          )}
                          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, marginBottom: 4 }}>
                            <input
                              type="checkbox"
                              checked={stripComments}
                              onChange={(e) => setStripComments(e.target.checked)}
                            />
                            <span>Strip % comments</span>
                          </label>
                          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, marginBottom: 8 }}>
                            <input
                              type="checkbox"
                              checked={anonymizeZip}
                              onChange={(e) => setAnonymizeZip(e.target.checked)}
                            />
                            <span>Anonymize author metadata</span>
                          </label>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            style={{ width: '100%' }}
                            disabled={zipExporting}
                            onClick={() => void handleDownloadZip()}
                          >
                            <Archive size={12} aria-hidden="true" />
                            {zipExporting ? 'Bundling .zip...' : 'Export Submission (.zip)'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                <div className="ribbon-group-title">File</div>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-items">
                  <button
                    type="button"
                    className="ribbon-btn ribbon-btn-prominent"
                    disabled={compilationState.status === 'compiling'}
                    title="Compile Document Now (Mod+B)"
                    onClick={() => void onCompileNow()}
                  >
                    <Play size={16} aria-hidden="true" />
                    <span>{compilationState.status === 'compiling' ? 'Building...' : 'Compile'}</span>
                  </button>

                  <button
                    type="button"
                    className={`ribbon-btn ${autoCompileEnabled ? 'ribbon-btn-active-teal' : ''}`}
                    aria-pressed={autoCompileEnabled}
                    title="Toggle live debounced client-side auto-compilation"
                    onClick={onToggleAutoCompile}
                  >
                    <Zap size={16} aria-hidden="true" />
                    <span>Auto: {autoCompileEnabled ? 'ON' : 'OFF'}</span>
                  </button>

                  <button
                    type="button"
                    className={`ribbon-btn ${fastDraftMode ? 'ribbon-btn-active-amber' : ''}`}
                    aria-pressed={fastDraftMode}
                    title="Fast Draft Mode: skip heavy raster figure embedding while typing"
                    onClick={onToggleFastDraftMode}
                  >
                    <Gauge size={16} aria-hidden="true" />
                    <span>Fast Draft</span>
                  </button>

                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Forward SyncTeX: Jump PDF to current editor line (Mod+Shift+J)"
                    onClick={onForwardSync}
                  >
                    <Crosshair size={16} aria-hidden="true" />
                    <span>Sync PDF</span>
                  </button>
                </div>
                <div className="ribbon-group-title">Typeset</div>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-items">
                  <button
                    type="button"
                    className={`ribbon-btn ${citationPopoverOpen ? 'ribbon-btn-active' : ''}`}
                    aria-expanded={citationPopoverOpen}
                    title="Smart Citations & CrossRef Quick-Picker (Mod+Shift+K)"
                    onClick={() => onSetCitationPopoverOpen(!citationPopoverOpen)}
                  >
                    <BookMarked size={16} aria-hidden="true" />
                    <span>Cite</span>
                  </button>

                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Open Relative Figure Assistant"
                    onClick={onOpenFigureAssistant}
                  >
                    <ImagePlus size={16} aria-hidden="true" />
                    <span>Figure</span>
                  </button>

                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Visual Math, Matrices, Booktabs Tables & PGFPlots Charts"
                    onClick={() => onOpenVisualTools('math')}
                  >
                    <Sigma size={16} aria-hidden="true" />
                    <span>Math &amp; Tables</span>
                  </button>
                </div>
                <div className="ribbon-group-title">Quick Insert</div>
              </div>
            </>
          )}

          {/* 2. INSERT TAB */}
          {activeTab === 'insert' && (
            <>
              <div className="ribbon-group">
                <div className="ribbon-group-items">
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Open Math Symbols & Equation Templates"
                    onClick={() => onOpenVisualTools('math')}
                  >
                    <Sigma size={16} aria-hidden="true" />
                    <span>Math Palette</span>
                  </button>
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Open Interactive Matrix Builder"
                    onClick={() => onOpenVisualTools('matrix')}
                  >
                    <Grid size={16} aria-hidden="true" />
                    <span>Matrix</span>
                  </button>
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Open 2D Spreadsheet & CSV Booktabs Table Editor"
                    onClick={() => onOpenVisualTools('table')}
                  >
                    <Table size={16} aria-hidden="true" />
                    <span>Table Grid</span>
                  </button>
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Open PGFPlots Line, Bar & Scatter Chart Builder"
                    onClick={() => onOpenVisualTools('chart')}
                  >
                    <BarChart3 size={16} aria-hidden="true" />
                    <span>Chart</span>
                  </button>
                </div>
                <div className="ribbon-group-title">Mathematics &amp; Data</div>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-items">
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Stage and insert PNG/JPG/PDF/SVG figures"
                    onClick={onOpenFigureAssistant}
                  >
                    <ImagePlus size={16} aria-hidden="true" />
                    <span>Figure</span>
                  </button>
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Insert citation or search CrossRef / DOI / arXiv (Mod+Shift+K)"
                    onClick={() => onSetCitationPopoverOpen(true)}
                  >
                    <BookMarked size={16} aria-hidden="true" />
                    <span>Citation</span>
                  </button>
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Add a structured BibTeX entry to references.bib"
                    onClick={onOpenNewBibEntry}
                  >
                    <FilePlus2 size={16} aria-hidden="true" />
                    <span>New .bib</span>
                  </button>
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Import entries from an external .bib file"
                    onClick={() => importBibInputRef.current?.click()}
                  >
                    <Upload size={16} aria-hidden="true" />
                    <span>Import .bib</span>
                  </button>
                </div>
                <div className="ribbon-group-title">Media &amp; Citations</div>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-items">
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Configure APA, IEEE, ACM, MLA, Thesis, or Lab Report (Mod+Shift+N)"
                    onClick={onOpenPaperWizard}
                  >
                    <Sparkles size={16} aria-hidden="true" />
                    <span>Paper Wizard</span>
                  </button>

                  <div className="ribbon-dropdown-wrap">
                    <button
                      type="button"
                      className="ribbon-btn"
                      aria-expanded={openMenu === 'blocks'}
                      title="Insert common LaTeX sections, equations, or expl3 blocks"
                      onClick={() => setOpenMenu((m) => (m === 'blocks' ? null : 'blocks'))}
                    >
                      <Code2 size={16} aria-hidden="true" />
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                        Blocks <ChevronDown size={9} aria-hidden="true" />
                      </span>
                    </button>
                    {openMenu === 'blocks' && (
                      <div className="ribbon-menu" role="menu">
                        <button
                          type="button"
                          className="ribbon-menu-item"
                          onClick={() => {
                            setOpenMenu(null);
                            onInsertSnippet('\\section{Section Title}\n', 0);
                          }}
                        >
                          \section&#123;...&#125;
                        </button>
                        <button
                          type="button"
                          className="ribbon-menu-item"
                          onClick={() => {
                            setOpenMenu(null);
                            onInsertSnippet('\\subsection{Subsection Title}\n', 0);
                          }}
                        >
                          \subsection&#123;...&#125;
                        </button>
                        <div className="ribbon-menu-sep" />
                        <button
                          type="button"
                          className="ribbon-menu-item"
                          onClick={() => {
                            setOpenMenu(null);
                            onInsertSnippet('\\begin{equation}\n  E = mc^2 \\label{eq:sample}\n\\end{equation}\n', 0);
                          }}
                        >
                          Numbered Equation (\begin&#123;equation&#125;)
                        </button>
                        <button
                          type="button"
                          className="ribbon-menu-item"
                          onClick={() => {
                            setOpenMenu(null);
                            onInsertSnippet(
                              '\\begin{align}\n  f(x) &= (x + 1)^2 \\\\\n       &= x^2 + 2x + 1\n\\end{align}\n',
                              0
                            );
                          }}
                        >
                          Aligned Equations (\begin&#123;align&#125;)
                        </button>
                        <div className="ribbon-menu-sep" />
                        <button
                          type="button"
                          className="ribbon-menu-item"
                          onClick={() => {
                            setOpenMenu(null);
                            onInsertSnippet('\\ExplSyntaxOn\n\n\\ExplSyntaxOff\n', 16);
                          }}
                        >
                          LaTeX3 Block (\ExplSyntaxOn ... \ExplSyntaxOff)
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Browse & insert CTAN packages in sidebar"
                    onClick={() => onOpenSidebarTab('packages')}
                  >
                    <Package size={16} aria-hidden="true" />
                    <span>Packages</span>
                  </button>

                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Browse LaTeX3 (expl3 / xparse) snippets in sidebar"
                    onClick={() => onOpenSidebarTab('latex3')}
                  >
                    <Braces size={16} aria-hidden="true" />
                    <span>Snippets</span>
                  </button>
                </div>
                <div className="ribbon-group-title">Structure &amp; LaTeX3</div>
              </div>
            </>
          )}

          {/* 3. DESIGN TAB */}
          {activeTab === 'design' && (
            <>
              <div className="ribbon-group">
                <div className="ribbon-group-items">
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Manage custom fonts and apply fontspec roles (Mod+Shift+F)"
                    onClick={onOpenFontManager}
                  >
                    <Type size={16} aria-hidden="true" />
                    <span>Font Manager</span>
                  </button>

                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Import a local .ttf, .otf, or .ttc font file"
                    onClick={() => importFontInputRef.current?.click()}
                  >
                    <Upload size={16} aria-hidden="true" />
                    <span>Import Font</span>
                  </button>

                  <div className="ribbon-dropdown-wrap">
                    <button
                      type="button"
                      className="ribbon-btn"
                      aria-expanded={openMenu === 'ctan-fonts'}
                      title="Apply a one-click CTAN document font package"
                      onClick={() => setOpenMenu((m) => (m === 'ctan-fonts' ? null : 'ctan-fonts'))}
                    >
                      <BookOpen size={16} aria-hidden="true" />
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                        CTAN Fonts <ChevronDown size={9} aria-hidden="true" />
                      </span>
                    </button>
                    {openMenu === 'ctan-fonts' && (
                      <div className="ribbon-menu" role="menu">
                        {CTAN_FONT_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            className="ribbon-menu-item"
                            onClick={() => {
                              setOpenMenu(null);
                              onInsertPackage(preset.packageName, preset.options);
                            }}
                          >
                            <span>{preset.name}</span>
                            <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                              {preset.classification}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="ribbon-dropdown-wrap">
                    <button
                      type="button"
                      className="ribbon-btn"
                      aria-expanded={openMenu === 'bib-style'}
                      title="Switch document bibliography citation style"
                      onClick={() => setOpenMenu((m) => (m === 'bib-style' ? null : 'bib-style'))}
                    >
                      <BookMarked size={16} aria-hidden="true" />
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                        Bib Style <ChevronDown size={9} aria-hidden="true" />
                      </span>
                    </button>
                    {openMenu === 'bib-style' && (
                      <div className="ribbon-menu" role="menu">
                        {BIB_STYLES.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            className="ribbon-menu-item"
                            onClick={() => {
                              setOpenMenu(null);
                              onChangeBibliographyStyle(st.id);
                            }}
                          >
                            <span>{st.label}</span>
                            {selectedBibliographyStyle === st.id && <Check size={12} aria-hidden="true" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className={`ribbon-btn ${isEmphAliased ? 'ribbon-btn-active-teal' : ''}`}
                    aria-pressed={isEmphAliased}
                    title="Toggle \\let\\emph\\textit alias in document preamble"
                    onClick={onToggleEmphAlias}
                  >
                    <Italic size={16} aria-hidden="true" />
                    <span>\emph→\textit</span>
                  </button>
                </div>
                <div className="ribbon-group-title">Document Typography</div>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-items">
                  <EditorTypographyPopover
                    fontFamily={editorFontFamily}
                    fontSize={editorFontSize}
                    customFonts={customFonts}
                    align="left"
                    variant="ribbon"
                    onChange={onChangeEditorTypography}
                  />

                  <div className="ribbon-theme-picker" title="Choose from 8 curated syntax-highlighting editor themes">
                    {activeThemeOpt.isLight ? (
                      <Sun size={14} color="var(--text-muted)" aria-hidden="true" />
                    ) : (
                      <Moon size={14} color="var(--text-muted)" aria-hidden="true" />
                    )}
                    <label htmlFor="ribbon-editor-theme-select" className="sr-only">
                      Code editor theme
                    </label>
                    <select
                      id="ribbon-editor-theme-select"
                      className="ribbon-theme-select"
                      value={editorTheme}
                      onChange={(e) => onChangeEditorTheme(e.target.value as EditorThemeId)}
                    >
                      <optgroup label="Light Themes">
                        {EDITOR_THEME_OPTIONS.filter((t) => t.isLight).map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Dark Themes">
                        {EDITOR_THEME_OPTIONS.filter((t) => !t.isLight).map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>

                  <button
                    type="button"
                    className="ribbon-btn"
                    disabled={editorFontSize <= 10}
                    title="Decrease editor font size"
                    onClick={() => onChangeEditorTypography(editorFontFamily, Math.max(10, editorFontSize - 1))}
                  >
                    <Type size={14} aria-hidden="true" />
                    <span>Size −</span>
                  </button>

                  <button
                    type="button"
                    className="ribbon-btn"
                    disabled={editorFontSize >= 24}
                    title="Increase editor font size"
                    onClick={() => onChangeEditorTypography(editorFontFamily, Math.min(24, editorFontSize + 1))}
                  >
                    <Type size={18} aria-hidden="true" />
                    <span>Size +</span>
                  </button>
                </div>
                <div className="ribbon-group-title">Editor Appearance</div>
              </div>
            </>
          )}

          {/* 4. REVIEW & SYNC TAB */}
          {activeTab === 'review' && (
            <>
              <div className="ribbon-group">
                <div className="ribbon-group-items">
                  <button
                    type="button"
                    className={`ribbon-btn ${proseSpellCheckEnabled ? 'ribbon-btn-active' : ''}`}
                    aria-pressed={proseSpellCheckEnabled}
                    title="Toggle LaTeX-aware prose spellcheck (Mod+Alt+;)"
                    onClick={onToggleSpellCheck}
                  >
                    {proseSpellCheckEnabled && spellingIssueCount > 0 && (
                      <span className="ribbon-btn-badge">{spellingIssueCount}</span>
                    )}
                    <SpellCheck size={16} aria-hidden="true" />
                    <span>Spellcheck</span>
                  </button>

                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Open Academic Pre-Flight Checklist"
                    onClick={onOpenPreflight}
                  >
                    {preflightWarningCount > 0 && (
                      <span className="ribbon-btn-badge">{preflightWarningCount}</span>
                    )}
                    <ShieldCheck size={16} aria-hidden="true" />
                    <span>Pre-Flight</span>
                  </button>

                  <button
                    type="button"
                    className={`ribbon-btn ${diagnosticsOpen ? 'ribbon-btn-active' : ''}`}
                    aria-pressed={diagnosticsOpen}
                    title="Toggle Diagnostics, Pre-Flight & TeX Transcript Drawer (Mod+J)"
                    onClick={onToggleDiagnostics}
                  >
                    {diagnosticCount > 0 && (
                      <span className={`ribbon-btn-badge ${errorCount > 0 ? 'ribbon-btn-badge--danger' : ''}`}>
                        {diagnosticCount}
                      </span>
                    )}
                    <Terminal size={16} aria-hidden="true" />
                    <span>Diagnostics</span>
                  </button>

                  <div className="ribbon-dropdown-wrap">
                    <button
                      type="button"
                      className={`ribbon-btn ${openMenu === 'rubric' ? 'ribbon-btn-active' : ''}`}
                      aria-expanded={openMenu === 'rubric'}
                      title="Inspect word/page counts and configure rubric budgets"
                      onClick={() => setOpenMenu((m) => (m === 'rubric' ? null : 'rubric'))}
                    >
                      <Gauge size={16} aria-hidden="true" />
                      <span>Word Budget</span>
                    </button>
                    <RubricTargetsPopover
                      open={openMenu === 'rubric'}
                      placement="bottom"
                      stats={academicStats}
                      targets={rubricTargets}
                      onClose={() => setOpenMenu(null)}
                      onSaveTargets={onUpdateRubricTargets}
                    />
                  </div>

                  <button
                    type="button"
                    className={`ribbon-btn ${rubricTargets.studentModeHideExpl3 ? 'ribbon-btn-active-teal' : ''}`}
                    aria-pressed={rubricTargets.studentModeHideExpl3}
                    title="Hide advanced LaTeX3 programming metrics for standard academic writing"
                    onClick={onToggleStudentMode}
                  >
                    <GraduationCap size={16} aria-hidden="true" />
                    <span>Student Mode</span>
                  </button>
                </div>
                <div className="ribbon-group-title">Proofing &amp; Quality</div>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-items">
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Manage Cloud Projects & Workspace Storage"
                    onClick={() => onOpenProjectsModal('projects')}
                  >
                    <Cloud size={16} aria-hidden="true" />
                    <span>Projects</span>
                  </button>

                  <button
                    type="button"
                    className={`ribbon-btn ${snapshotPopoverOpen ? 'ribbon-btn-active' : ''}`}
                    disabled={!activeProject}
                    aria-expanded={snapshotPopoverOpen}
                    title="Save & Snapshot with a custom message (Mod+Alt+S)"
                    onClick={() => onSetSnapshotPopoverOpen(!snapshotPopoverOpen)}
                  >
                    <Camera size={16} aria-hidden="true" />
                    <span>Snapshot...</span>
                  </button>

                  <button
                    type="button"
                    className="ribbon-btn"
                    disabled={!activeProject || syncState === 'saving'}
                    title="Sync active project to cloud workspace"
                    onClick={() => void onQuickSave()}
                  >
                    <RefreshCw size={16} className={syncState === 'saving' ? 'spin-icon' : ''} aria-hidden="true" />
                    <span>{syncState === 'saving' ? 'Syncing...' : 'Sync Now'}</span>
                  </button>

                  <button
                    type="button"
                    className="ribbon-btn"
                    disabled={!activeProject}
                    title="Browse Version History & Restore Snapshots (Mod+Alt+H)"
                    onClick={onOpenHistory}
                  >
                    <History size={16} aria-hidden="true" />
                    <span>History</span>
                  </button>

                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Create a new project in your workspace"
                    onClick={() => onOpenProjectsModal('create')}
                  >
                    <FolderPlus size={16} aria-hidden="true" />
                    <span>New Project</span>
                  </button>
                </div>
                <div className="ribbon-group-title">Workspace &amp; Version History</div>
              </div>
            </>
          )}

          {/* 5. VIEW TAB */}
          {activeTab === 'view' && (
            <>
              <div className="ribbon-group">
                <div className="ribbon-group-items">
                  <button
                    type="button"
                    className={`ribbon-btn ${sidebarOpen ? 'ribbon-btn-active' : ''}`}
                    aria-pressed={sidebarOpen}
                    title="Toggle Left Workspace Sidebar (Mod+\)"
                    onClick={onToggleSidebar}
                  >
                    <PanelLeft size={16} aria-hidden="true" />
                    <span>Sidebar</span>
                  </button>
                  <button
                    type="button"
                    className={`ribbon-btn ${diagnosticsOpen ? 'ribbon-btn-active' : ''}`}
                    aria-pressed={diagnosticsOpen}
                    title="Toggle Bottom Diagnostics & Log Drawer (Mod+J)"
                    onClick={onToggleDiagnostics}
                  >
                    <Terminal size={16} aria-hidden="true" />
                    <span>Console</span>
                  </button>
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Open Document Outline in sidebar"
                    onClick={() => onOpenSidebarTab('outline')}
                  >
                    <ListTree size={16} aria-hidden="true" />
                    <span>Outline</span>
                  </button>
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Open BibTeX Citation Manager in sidebar"
                    onClick={() => onOpenSidebarTab('bibtex')}
                  >
                    <BookOpen size={16} aria-hidden="true" />
                    <span>BibTeX</span>
                  </button>
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Open Starter Templates in sidebar"
                    onClick={() => onOpenSidebarTab('templates')}
                  >
                    <FileStack size={16} aria-hidden="true" />
                    <span>Templates</span>
                  </button>
                </div>
                <div className="ribbon-group-title">Workspace Panels</div>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-items">
                  <button
                    type="button"
                    className={`ribbon-btn ${activeFilePath === mainTexName ? 'ribbon-btn-active' : ''}`}
                    title={`Edit ${mainTexName}`}
                    onClick={() => onSelectEditorFile(mainTexName)}
                  >
                    <FileCode2 size={16} aria-hidden="true" />
                    <span>Main .tex</span>
                  </button>
                  <button
                    type="button"
                    className={`ribbon-btn ${activeFilePath === bibFileName ? 'ribbon-btn-active' : ''}`}
                    title={`Edit ${bibFileName}`}
                    onClick={() => onSelectEditorFile(bibFileName)}
                  >
                    <BookOpen size={16} aria-hidden="true" />
                    <span>Bib .bib ({bibEntries.length})</span>
                  </button>
                </div>
                <div className="ribbon-group-title">Editor Buffer</div>
              </div>

              <div className="ribbon-divider" />

              <div className="ribbon-group">
                <div className="ribbon-group-items">
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Zoom Out PDF Preview"
                    onClick={() =>
                      onChangePdfZoom(Number(Math.max(0.4, pdfEffectiveScale - 0.15).toFixed(2)))
                    }
                  >
                    <ZoomOut size={16} aria-hidden="true" />
                    <span>Zoom Out</span>
                  </button>
                  <button
                    type="button"
                    className={`ribbon-btn ${pdfZoomMode === 'fit-width' ? 'ribbon-btn-active' : ''}`}
                    title="Fit PDF Width to Preview Pane"
                    onClick={() => onChangePdfZoom('fit-width')}
                  >
                    <Maximize2 size={16} aria-hidden="true" />
                    <span>Fit Width</span>
                  </button>
                  <button
                    type="button"
                    className="ribbon-btn"
                    title="Zoom In PDF Preview"
                    onClick={() =>
                      onChangePdfZoom(Number(Math.min(2.5, pdfEffectiveScale + 0.15).toFixed(2)))
                    }
                  >
                    <ZoomIn size={16} aria-hidden="true" />
                    <span>Zoom In</span>
                  </button>
                </div>
                <div className="ribbon-group-title">PDF Preview Zoom</div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Ribbon-Anchored Global Popovers (accessible from any tab or shortcut even when collapsed) */}
      <div style={{ position: 'absolute', top: '100%', right: 16, zIndex: 65 }}>
        <CitationPickerPopover
          open={citationPopoverOpen}
          bibEntries={bibEntries}
          bibSearchResults={bibSearchResults}
          isSearching={isSearchingCitations}
          selectedStyle={selectedCitationStyle}
          onClose={() => onSetCitationPopoverOpen(false)}
          onSearch={onSearchCitations}
          onLookup={onLookupCitation}
          onImportEntry={onImportBibEntry}
          onInsertCitation={onInsertCitation}
          onOpenNewBibEntry={() => {
            onSetCitationPopoverOpen(false);
            onOpenNewBibEntry();
          }}
          onOpenRawBib={() => {
            onSetCitationPopoverOpen(false);
            onOpenRawBibInEditor();
          }}
        />
      </div>

      <div style={{ position: 'absolute', top: '100%', left: 16, zIndex: 65 }}>
        <SnapshotSavePopover
          open={snapshotPopoverOpen}
          projectName={activeProject?.displayName ?? 'Project'}
          changedFiles={Object.keys(projectFiles)}
          onClose={() => onSetSnapshotPopoverOpen(false)}
          onSaveSnapshot={onSaveWithMessage}
        />
      </div>
    </header>
  );
};
