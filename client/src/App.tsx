import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Sparkles, X } from 'lucide-react';
import type { BibEntry, PdfZoomMode } from '@shared/types';
import { WorkspaceProvider, useWorkspaceStore } from './state/useWorkspaceStore';
import { AuthGateView } from './components/auth/AuthGateView';
import { DesktopHomePage } from './components/home/DesktopHomePage';
import { RibbonToolbar } from './components/layout/RibbonToolbar';
import { SidebarPanel, type SidebarTabId } from './components/layout/SidebarPanel';
import { DiagnosticsDrawer, type DrawerTabId } from './components/layout/DiagnosticsDrawer';
import { StatusBar } from './components/layout/StatusBar';
import { LaTeXCodeEditor } from './components/editor/LaTeXCodeEditor';
import { PDFPreviewPane } from './components/preview/PDFPreviewPane';
import { ProjectManagerModal } from './components/projects/ProjectManagerModal';
import { ProjectHistoryModal } from './components/projects/ProjectHistoryModal';
import { ConflictResolutionBanner } from './components/projects/ConflictResolutionBanner';
import { PaperWizardModal } from './components/academic/PaperWizardModal';
import { VisualToolsModal } from './components/academic/VisualToolsModal';
import { FigureAssistantModal } from './components/academic/FigureAssistantModal';
import { FontManagerModal } from './components/academic/FontManagerModal';
import { BibEntryEditorModal } from './components/academic/BibEntryEditorModal';

function readInitialStudioTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem('latexap.studioTheme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function resolveRouteFromPathname(pathname: string): 'home' | 'web' {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/web' || clean.startsWith('/web/')) {
    return 'web';
  }
  return 'home';
}

interface StudioWorkspaceProps {
  studioTheme: 'light' | 'dark';
  onToggleStudioTheme: () => void;
  onBackToHome: () => void;
}

function StudioWorkspace({
  studioTheme,
  onToggleStudioTheme,
  onBackToHome,
}: StudioWorkspaceProps): React.ReactElement {
  const store = useWorkspaceStore();

  const [viewportWidth, setViewportWidth] = useState<number>(
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerWidth >= 1200 : true
  );
  const [sidebarWidth, setSidebarWidth] = useState<number>(272);
  const [sidebarTab, setSidebarTab] = useState<SidebarTabId>('outline');

  const [splitRatio, setSplitRatio] = useState<number>(0.5);
  const [mobileView, setMobileView] = useState<'code' | 'pdf' | 'split'>('code');

  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [drawerHeight, setDrawerHeight] = useState<number>(190);
  const [drawerTab, setDrawerTab] = useState<DrawerTabId>('diagnostics');

  // Shared PDF Zoom state synced between Ribbon View tab, PDFPreviewPane, and StatusBar stepper
  const [pdfZoomMode, setPdfZoomMode] = useState<PdfZoomMode>('fit-width');
  const [pdfEffectiveScale, setPdfEffectiveScale] = useState<number>(1.0);

  // Modals & Popovers
  const [projectsModalState, setProjectsModalState] = useState<{
    open: boolean;
    mode: 'projects' | 'storage' | 'create';
  }>({ open: false, mode: 'projects' });
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [snapshotPopoverOpen, setSnapshotPopoverOpen] = useState(false);
  const [citationPopoverOpen, setCitationPopoverOpen] = useState(false);
  const [wizardState, setWizardState] = useState<{ open: boolean; templateId?: string }>({
    open: false,
  });
  const [visualToolsState, setVisualToolsState] = useState<{
    open: boolean;
    tab: 'math' | 'matrix' | 'table' | 'chart';
  }>({ open: false, tab: 'math' });
  const [figureModalState, setFigureModalState] = useState<{ open: boolean; file: File | null }>({
    open: false,
    file: null,
  });
  const [fontManagerOpen, setFontManagerOpen] = useState(false);
  const [bibEditorState, setBibEditorState] = useState<{
    open: boolean;
    entry: BibEntry | null;
  }>({ open: false, entry: null });
  const [showOnboardingBanner, setShowOnboardingBanner] = useState(true);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const skipNextFocusRestoreRef = useRef<boolean>(false);

  const captureFocusTrigger = () => {
    skipNextFocusRestoreRef.current = false;
    if (document.activeElement instanceof HTMLElement) {
      lastTriggerRef.current = document.activeElement;
    }
  };

  const restoreFocusTrigger = () => {
    if (skipNextFocusRestoreRef.current) {
      skipNextFocusRestoreRef.current = false;
      return;
    }
    requestAnimationFrame(() => {
      lastTriggerRef.current?.focus();
    });
  };

  const ensureTexBufferActive = useCallback(() => {
    if (store.activeFilePath.toLowerCase().endsWith('.bib')) {
      store.setActiveFilePath(store.activeProject?.mainTexFile || 'main.tex');
    }
  }, [store]);

  useEffect(() => {
    const onResize = () => {
      setViewportWidth(window.innerWidth);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Announce compile completion politely for screen readers
  useEffect(() => {
    if (store.compilationState.status === 'success') {
      setLiveAnnouncement(
        `PDF Ready in ${store.compilationState.durationMs} milliseconds, ${store.compilationState.pageCount} pages`
      );
    } else if (store.compilationState.status === 'failed') {
      setLiveAnnouncement(`Compilation failed with ${store.compilationState.errorCount} errors`);
    }
  }, [store.compilationState]);

  const handleQuickSave = useCallback(async () => {
    await store.saveProject();
    setLiveAnnouncement('Saved project to cloud workspace');
  }, [store]);

  const openHistoryModal = useCallback(() => {
    captureFocusTrigger();
    setHistoryModalOpen(true);
    void store.loadSnapshots();
  }, [store]);

  const handleOpenRawBib = useCallback(() => {
    store.setActiveFilePath(store.activeProject?.bibFile || 'references.bib');
  }, [store]);

  const handleGoogleReauth = useCallback(() => {
    const clientId = store.authConfig?.googleClientId;
    if (!clientId) return;
    const triggerPrompt = () => {
      window.google?.accounts?.id?.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response.credential) {
            void store.loginWithGoogleToken(response.credential);
          }
        },
      });
      window.google?.accounts?.id?.prompt();
    };
    if (window.google?.accounts?.id) {
      triggerPrompt();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = triggerPrompt;
    document.head.appendChild(script);
  }, [store]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    if (!store.currentUser) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();

      if (key === 's' && e.altKey && !e.shiftKey) {
        e.preventDefault();
        setSnapshotPopoverOpen((prev) => !prev);
      } else if (key === 's' && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        void handleQuickSave();
      } else if (key === 'h' && e.altKey) {
        e.preventDefault();
        openHistoryModal();
      } else if (key === 'b' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        void store.compileNow();
      } else if (key === 'j' && e.shiftKey) {
        e.preventDefault();
        store.triggerForwardSync();
      } else if (key === 'j' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        setDrawerOpen((prev) => !prev);
      } else if (key === 'n' && e.shiftKey) {
        e.preventDefault();
        captureFocusTrigger();
        setWizardState({ open: true });
      } else if (key === 'k' && e.shiftKey) {
        e.preventDefault();
        setCitationPopoverOpen((prev) => !prev);
      } else if (key === 'f' && e.shiftKey) {
        e.preventDefault();
        captureFocusTrigger();
        setFontManagerOpen(true);
      } else if (e.key === '\\' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        setSidebarOpen((prev) => !prev);
      } else if ((key === ';' || e.code === 'Semicolon') && e.altKey) {
        e.preventDefault();
        store.toggleProseSpellCheck(!store.proseSpellCheckEnabled);
      } else if (key === 'e' && e.shiftKey && e.altKey) {
        e.preventDefault();
        void store.exportSubmissionZip();
      } else if (key === 'e' && e.shiftKey && !e.altKey) {
        e.preventDefault();
        store.exportCompiledPDF();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleQuickSave, openHistoryModal, store]);

  // Splitter Drag Handlers
  const startSidebarResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    const onMove = (moveEvent: MouseEvent) => {
      const next = Math.min(380, Math.max(240, startWidth + (moveEvent.clientX - startX)));
      setSidebarWidth(next);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startSplitPaneResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const container = splitContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const onMove = (moveEvent: MouseEvent) => {
      const ratio = (moveEvent.clientX - rect.left) / Math.max(1, rect.width);
      setSplitRatio(Math.min(0.75, Math.max(0.25, ratio)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startDrawerResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = drawerHeight;
    const onMove = (moveEvent: MouseEvent) => {
      const next = Math.min(420, Math.max(140, startH - (moveEvent.clientY - startY)));
      setDrawerHeight(next);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  if (store.authLoading && !store.currentUser) {
    return (
      <main
        className="auth-gate"
        aria-label="Loading workspace"
        style={{ flexDirection: 'column', gap: 12 }}
      >
        <Loader2 size={28} className="spin-icon" color="var(--accent-text)" aria-hidden="true" />
        <div style={{ fontWeight: 600 }}>Loading your workspace...</div>
      </main>
    );
  }

  if (!store.currentUser) {
    return (
      <AuthGateView
        authConfig={store.authConfig}
        authLoading={store.authLoading}
        authError={store.authError}
        onGoogleToken={store.loginWithGoogleToken}
        onDevLogin={store.loginWithDevPersona}
        onBackToHome={onBackToHome}
      />
    );
  }

  const isCompactViewport = viewportWidth < 1200;
  const isMobileViewport = viewportWidth < 900;
  const showCodePane = !isMobileViewport || mobileView === 'code' || mobileView === 'split';
  const showPdfPane = !isMobileViewport || mobileView === 'pdf' || mobileView === 'split';
  const preflightWarningCount = store.preflightReport.items.filter((i) => i.severity !== 'pass').length;
  const errorCount = store.diagnostics.filter((d) => d.severity === 'Error').length;
  const diagnosticCount = store.diagnostics.length;

  return (
    <div className="studio-shell">
      {/* WCAG 2.1 AA Skip Link */}
      <a href="#latex-code-editor-region" className="skip-link">
        Skip to LaTeX Editor
      </a>

      {/* Polite screen reader announcements */}
      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      {/* Non-blocking Session Expiry Warning (zero data loss) */}
      {store.authError && (
        <div className="studio-banner studio-banner--warning" role="alert" aria-live="assertive">
          <div className="studio-banner__content">
            <AlertTriangle size={15} aria-hidden="true" />
            <span>{store.authError}</span>
          </div>
          <div className="studio-banner__actions">
            {store.authConfig?.googleClientId && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleGoogleReauth}
              >
                Re-authenticate with Google
              </button>
            )}
            {store.authConfig?.devAuthEnabled && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void store.loginWithDevPersona(store.currentUser!.email, store.currentUser!.name)}
              >
                Re-authenticate Dev Session
              </button>
            )}
          </div>
        </div>
      )}

      {/* Sync Conflict Recovery Banner */}
      {store.conflictInfo && (
        <ConflictResolutionBanner conflictInfo={store.conflictInfo} onResolve={store.resolveConflict} />
      )}

      {/* First-Time Onboarding Tip Banner */}
      {showOnboardingBanner && store.projects.length <= 1 && !store.activeProject?.lastSnapshotId && (
        <div className="studio-banner studio-banner--info" role="region" aria-label="Getting started tip">
          <div className="studio-banner__content">
            <Sparkles size={14} aria-hidden="true" />
            <span>
              Welcome to LaTeXaP-WeB! Start writing LaTeX3 right away or scaffold a formatted paper.
            </span>
          </div>
          <div className="studio-banner__actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                captureFocusTrigger();
                setWizardState({ open: true });
              }}
            >
              Launch Paper Setup Wizard →
            </button>
            <button
              type="button"
              className="btn btn-icon btn-ghost btn-sm"
              aria-label="Dismiss welcome banner"
              onClick={() => setShowOnboardingBanner(false)}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <RibbonToolbar
        user={store.currentUser}
        authConfig={store.authConfig}
        storageStatus={store.storageStatus}
        activeProject={store.activeProject}
        projectFiles={store.projectFiles}
        activeFilePath={store.activeFilePath}
        isDirty={store.isDirty}
        syncState={store.syncState}
        compilationState={store.compilationState}
        autoCompileEnabled={store.autoCompileEnabled}
        fastDraftMode={store.fastDraftMode}
        studioTheme={studioTheme}
        editorTheme={store.editorTheme}
        editorFontFamily={store.editorFontFamily}
        editorFontSize={store.editorFontSize}
        customFonts={store.customFonts}
        sidebarOpen={sidebarOpen}
        diagnosticsOpen={drawerOpen}
        mobileView={mobileView}
        bibEntries={store.bibEntries}
        bibSearchResults={store.bibSearchResults}
        isSearchingCitations={store.isSearchingCitations}
        selectedCitationStyle={store.selectedCitationStyle}
        selectedBibliographyStyle={store.selectedBibliographyStyle}
        isEmphAliased={store.isEmphAliased}
        proseSpellCheckEnabled={store.proseSpellCheckEnabled}
        spellingIssueCount={store.spellingIssues.length}
        diagnosticCount={diagnosticCount}
        errorCount={errorCount}
        preflightWarningCount={preflightWarningCount}
        academicStats={store.academicStats}
        rubricTargets={store.rubricTargets}
        pdfAvailable={Boolean(store.pdfBytes)}
        pdfZoomMode={pdfZoomMode}
        pdfEffectiveScale={pdfEffectiveScale}
        snapshotPopoverOpen={snapshotPopoverOpen}
        citationPopoverOpen={citationPopoverOpen}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        onOpenSidebarTab={(tab) => {
          setSidebarOpen(true);
          setSidebarTab(tab);
        }}
        onToggleDiagnostics={() => setDrawerOpen((prev) => !prev)}
        onChangeMobileView={setMobileView}
        onOpenProjectsModal={(mode) => {
          captureFocusTrigger();
          setProjectsModalState({ open: true, mode });
        }}
        onNewBlankDocument={store.createNewBlankDocument}
        onApplyTemplate={store.applyTemplate}
        onOpenLocalTexFile={store.openLocalTexFile}
        onQuickSave={handleQuickSave}
        onSetSnapshotPopoverOpen={setSnapshotPopoverOpen}
        onSaveWithMessage={async (msg) => {
          await store.saveProject(msg);
          setLiveAnnouncement(`Saved snapshot: ${msg}`);
        }}
        onOpenHistory={openHistoryModal}
        onToggleAutoCompile={() => store.setAutoCompileEnabled(!store.autoCompileEnabled)}
        onToggleFastDraftMode={() => store.setFastDraftMode(!store.fastDraftMode)}
        onCompileNow={store.compileNow}
        onForwardSync={() => store.triggerForwardSync()}
        onOpenVisualTools={(tab = 'math') => {
          captureFocusTrigger();
          setVisualToolsState({ open: true, tab });
        }}
        onSetCitationPopoverOpen={setCitationPopoverOpen}
        onSearchCitations={store.searchCitations}
        onLookupCitation={store.lookupCitationByIdentifier}
        onImportBibEntry={store.importBibEntry}
        onImportBibFile={store.importBibFile}
        onOpenNewBibEntry={() => {
          captureFocusTrigger();
          setBibEditorState({ open: true, entry: null });
        }}
        onOpenRawBibInEditor={handleOpenRawBib}
        onInsertCitation={(entry, style, locator) => {
          ensureTexBufferActive();
          store.insertFormattedCitation(entry, style, locator);
        }}
        onOpenPaperWizard={() => {
          captureFocusTrigger();
          setWizardState({ open: true });
        }}
        onInsertSnippet={(text, backtrackOffset) => {
          ensureTexBufferActive();
          store.insertTextAtCaret(text, backtrackOffset);
        }}
        onOpenFontManager={() => {
          captureFocusTrigger();
          setFontManagerOpen(true);
        }}
        onUploadFont={store.uploadCustomFont}
        onInsertPackage={store.insertPackage}
        onChangeBibliographyStyle={store.applyBibliographyStyle}
        onToggleEmphAlias={() => store.toggleEmphToTextitAlias()}
        onChangeEditorTheme={store.setEditorTheme}
        onChangeEditorTypography={store.setEditorTypography}
        onToggleSpellCheck={() => store.toggleProseSpellCheck(!store.proseSpellCheckEnabled)}
        onUpdateRubricTargets={store.updateRubricTargets}
        onToggleStudentMode={() => {
          void store.updateRubricTargets({
            ...store.rubricTargets,
            studentModeHideExpl3: !store.rubricTargets.studentModeHideExpl3,
          });
        }}
        onOpenFigureAssistant={() => {
          captureFocusTrigger();
          setFigureModalState({ open: true, file: null });
        }}
        onExportPDF={store.exportCompiledPDF}
        onExportZip={store.exportSubmissionZip}
        onOpenPreflight={() => {
          setDrawerOpen(true);
          setDrawerTab('preflight');
        }}
        onSelectEditorFile={store.setActiveFilePath}
        onChangePdfZoom={setPdfZoomMode}
        onToggleStudioTheme={onToggleStudioTheme}
        onBackToHome={onBackToHome}
        onSwitchDevUser={store.loginWithDevPersona}
        onLogout={store.logout}
      />

      <main aria-label="LaTeX Studio Workspace" className="workspace-body">
        {sidebarOpen && (
          <>
            <SidebarPanel
              width={sidebarWidth}
              isOverlay={isCompactViewport}
              activeTab={sidebarTab}
              projects={store.projects}
              activeProject={store.activeProject}
              storageStatus={store.storageStatus}
              isDirty={store.isDirty}
              sourceText={store.sourceText}
              outlineItems={store.outlineItems}
              customFonts={store.customFonts}
              bibEntries={store.bibEntries}
              bibSearchResults={store.bibSearchResults}
              isSearchingCitations={store.isSearchingCitations}
              selectedBibliographyStyle={store.selectedBibliographyStyle}
              studentModeHideExpl3={store.rubricTargets.studentModeHideExpl3}
              editorTheme={store.editorTheme}
              editorFontFamily={store.editorFontFamily}
              editorFontSize={store.editorFontSize}
              isEmphAliased={store.isEmphAliased}
              onChangeEditorTheme={store.setEditorTheme}
              onChangeEditorTypography={store.setEditorTypography}
              onToggleEmphAlias={() => store.toggleEmphToTextitAlias()}
              onSelectTab={setSidebarTab}
              onSwitchProject={store.switchProject}
              onSaveAndSwitchProject={async (slug) => {
                await store.saveProject();
                await store.switchProject(slug);
              }}
              onOpenNewProject={() => {
                captureFocusTrigger();
                setProjectsModalState({ open: true, mode: 'create' });
              }}
              onOpenStorageModal={() => {
                captureFocusTrigger();
                setProjectsModalState({ open: true, mode: 'storage' });
              }}
              onOpenHistoryModal={openHistoryModal}
              onSelectOutlineItem={(line) => {
                store.setActiveFilePath(store.activeProject?.mainTexFile || 'main.tex');
                store.jumpToSourceLine(line);
                store.triggerForwardSync(line);
              }}
              onInsertPackage={store.insertPackage}
              onUploadFont={store.uploadCustomFont}
              onApplyFontToDocument={store.applyFontToDocument}
              onOpenFontManager={() => {
                captureFocusTrigger();
                setFontManagerOpen(true);
              }}
              onChangeBibliographyStyle={store.applyBibliographyStyle}
              onSearchCitations={store.searchCitations}
              onLookupIdentifier={store.lookupCitationByIdentifier}
              onImportBibEntry={store.importBibEntry}
              onImportBibFile={store.importBibFile}
              onOpenNewBibEntry={() => {
                captureFocusTrigger();
                setBibEditorState({ open: true, entry: null });
              }}
              onEditBibEntry={(entry) => {
                captureFocusTrigger();
                setBibEditorState({ open: true, entry });
              }}
              onDeleteBibEntry={store.deleteBibEntry}
              onOpenRawBibInEditor={handleOpenRawBib}
              onInsertCitation={(entry, style, locator) => {
                ensureTexBufferActive();
                store.insertFormattedCitation(entry, style, locator);
              }}
              onInsertText={(text, backtrackOffset) => {
                ensureTexBufferActive();
                store.insertTextAtCaret(text, backtrackOffset);
              }}
              onApplyTemplate={store.applyTemplate}
              onOpenWizard={(tplId) => {
                captureFocusTrigger();
                setWizardState({ open: true, templateId: tplId });
              }}
            />
            {!isCompactViewport && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize sidebar"
                className="splitter-vertical"
                onMouseDown={startSidebarResize}
              />
            )}
          </>
        )}

        <div className="studio-center">
          <div ref={splitContainerRef} className="split-panes">
            {/* Left Split Pane: LaTeX3 Code Editor */}
            <section
              aria-label="LaTeX3 Source Editor"
              className={`studio-pane ${!showCodePane ? 'is-hidden-mobile' : ''}`}
              style={{ width: showPdfPane ? `${splitRatio * 100}%` : '100%' }}
            >
              <LaTeXCodeEditor
                activeFilePath={store.activeFilePath}
                projectFiles={store.projectFiles}
                sourceText={store.sourceText}
                isDirty={store.isDirty}
                editorTheme={store.editorTheme}
                editorFontFamily={store.editorFontFamily}
                editorFontSize={store.editorFontSize}
                diagnostics={store.diagnostics}
                demystifiedDiagnostics={store.demystifiedDiagnostics}
                bibEntries={store.bibEntries}
                proseSpellCheckEnabled={store.proseSpellCheckEnabled}
                spellingIssues={store.spellingIssues}
                studentModeHideExpl3={store.rubricTargets.studentModeHideExpl3}
                pendingInsertion={store.pendingInsertion}
                pendingJumpToLine={store.pendingJumpToLine}
                onChangeSource={store.setSourceText}
                onChangeFile={store.setActiveFilePath}
                onCursorLineChange={store.setCursorLine}
                onConsumePendingInsertion={store.consumePendingInsertion}
                onApplySpellingSuggestion={store.applySpellingSuggestion}
                onIgnoreSpellingWord={store.ignoreSpellingWord}
                onApplyFix={(diag) => {
                  if (diag.fixOperation) {
                    store.applyAcademicFix(diag.fixOperation);
                    setLiveAnnouncement(`Applied fix: ${diag.fixButtonTitle ?? diag.shortTitle}`);
                  }
                }}
                onDropFigure={(file) => {
                  captureFocusTrigger();
                  setFigureModalState({ open: true, file });
                }}
                onDropBib={(file) => void store.importBibFile(file)}
                onDropFont={(file) => void store.uploadCustomFont(file)}
              />
            </section>

            {showCodePane && showPdfPane && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize editor and PDF preview split"
                className="splitter-vertical split-pane-divider"
                onMouseDown={startSplitPaneResize}
              />
            )}

            {/* Right Split Pane: Client-Side Live PDF Preview */}
            <section
              aria-label="Client-Side PDF Preview"
              className={`studio-pane ${!showPdfPane ? 'is-hidden-mobile' : ''}`}
              style={{ flex: 1 }}
            >
              <PDFPreviewPane
                pdfBytes={store.pdfBytes}
                compilationState={store.compilationState}
                fastDraftMode={store.fastDraftMode}
                zoomMode={pdfZoomMode}
                forwardSyncBox={store.forwardSyncBox}
                onChangeZoomMode={setPdfZoomMode}
                onEffectiveScaleChange={setPdfEffectiveScale}
                onBackwardSync={store.triggerBackwardSync}
                onCompileNow={store.compileNow}
              />
            </section>
          </div>

          {drawerOpen && (
            <div
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize diagnostics drawer"
              className="splitter-horizontal"
              onMouseDown={startDrawerResize}
            />
          )}

          <DiagnosticsDrawer
            open={drawerOpen}
            height={drawerHeight}
            activeTab={drawerTab}
            demystifiedDiagnostics={store.demystifiedDiagnostics}
            preflightReport={store.preflightReport}
            texLogText={store.texLogText}
            contextAdvice={store.contextAdvice}
            onSelectTab={setDrawerTab}
            onClose={() => setDrawerOpen(false)}
            onJumpToLine={store.jumpToSourceLine}
            onApplyFix={(op) => {
              store.applyAcademicFix(op);
              setLiveAnnouncement('Applied diagnostic fix');
            }}
            onOpenCitationsTab={() => {
              setSidebarOpen(true);
              setSidebarTab('bibtex');
            }}
            onInsertSnippet={(s) => {
              ensureTexBufferActive();
              store.insertTextAtCaret(s, 0);
            }}
            onInsertPackage={store.insertPackage}
          />
        </div>
      </main>

      <StatusBar
        diagnostics={store.diagnostics}
        preflightReport={store.preflightReport}
        academicStats={store.academicStats}
        rubricTargets={store.rubricTargets}
        syncState={store.syncState}
        storageStatus={store.storageStatus}
        pdfZoomMode={pdfZoomMode}
        pdfEffectiveScale={pdfEffectiveScale}
        onChangePdfZoom={setPdfZoomMode}
        onToggleDiagnostics={() => setDrawerOpen((prev) => !prev)}
        onOpenPreflight={() => {
          setDrawerOpen(true);
          setDrawerTab('preflight');
        }}
        onOpenHistory={openHistoryModal}
        onUpdateRubricTargets={store.updateRubricTargets}
      />

      {/* Modals */}
      <ProjectManagerModal
        open={projectsModalState.open}
        initialMode={projectsModalState.mode}
        projects={store.projects}
        activeProject={store.activeProject}
        storageStatus={store.storageStatus}
        isDirty={store.isDirty}
        onClose={() => {
          setProjectsModalState((prev) => ({ ...prev, open: false }));
          restoreFocusTrigger();
        }}
        onCreateProject={store.createProject}
        onSwitchProject={store.switchProject}
        onSaveAndSwitchProject={async (slug) => {
          await store.saveProject();
          await store.switchProject(slug);
        }}
        onRenameProject={store.renameProject}
        onDuplicateProject={store.duplicateProject}
        onDeleteProject={store.deleteProject}
        onTestStorage={store.testStorageConnection}
        onSyncNow={() => store.saveProject()}
        onOpenWizardAfterCreate={() => setWizardState({ open: true })}
      />

      <ProjectHistoryModal
        open={historyModalOpen}
        projectName={store.activeProject?.displayName ?? 'Project'}
        snapshots={store.snapshots}
        onClose={() => {
          setHistoryModalOpen(false);
          restoreFocusTrigger();
        }}
        onPreviewSnapshot={store.previewSnapshot}
        onRestoreSnapshot={store.restoreSnapshot}
      />

      <PaperWizardModal
        open={wizardState.open}
        initialTemplateId={wizardState.templateId}
        isDirty={store.isDirty}
        onClose={() => {
          setWizardState({ open: false });
          restoreFocusTrigger();
        }}
        onApply={store.applyPaperSetupWizard}
      />

      <VisualToolsModal
        open={visualToolsState.open}
        initialTab={visualToolsState.tab}
        onClose={() => {
          setVisualToolsState((prev) => ({ ...prev, open: false }));
          restoreFocusTrigger();
        }}
        onInsertMath={(tex) => {
          skipNextFocusRestoreRef.current = true;
          ensureTexBufferActive();
          store.insertTextAtCaret(tex, 0);
        }}
        onInsertTable={(grid) => {
          skipNextFocusRestoreRef.current = true;
          ensureTexBufferActive();
          store.insertSpreadsheetTable(grid);
        }}
        onInsertChart={(chart) => {
          skipNextFocusRestoreRef.current = true;
          ensureTexBufferActive();
          store.insertPGFPlotChart(chart);
        }}
      />

      <FigureAssistantModal
        open={figureModalState.open}
        initialFile={figureModalState.file}
        onClose={() => {
          setFigureModalState({ open: false, file: null });
          restoreFocusTrigger();
        }}
        onUploadAndInsert={async (primary, secondary, config) => {
          skipNextFocusRestoreRef.current = true;
          ensureTexBufferActive();
          await store.uploadAndInsertFigure(primary, secondary, config);
        }}
      />

      <FontManagerModal
        open={fontManagerOpen}
        customFonts={store.customFonts}
        onClose={() => {
          setFontManagerOpen(false);
          restoreFocusTrigger();
        }}
        onUploadFont={store.uploadCustomFont}
        onRenameFont={store.renameCustomFont}
        onDeleteFont={store.deleteCustomFont}
        onApplyFontToDocument={store.applyFontToDocument}
      />

      <BibEntryEditorModal
        open={bibEditorState.open}
        editingEntry={bibEditorState.entry}
        existingKeys={store.bibEntries.map((e) => e.citeKey)}
        onClose={() => {
          setBibEditorState({ open: false, entry: null });
          restoreFocusTrigger();
        }}
        onSaveEntry={(entry, originalKey) => store.saveBibEntry(entry, originalKey)}
        onDeleteEntry={store.deleteBibEntry}
        onOpenRawBib={handleOpenRawBib}
      />
    </div>
  );
}

export function App(): React.ReactElement {
  const [studioTheme, setStudioTheme] = useState<'light' | 'dark'>(readInitialStudioTheme);
  const [activeRoute, setActiveRoute] = useState<'home' | 'web'>(() =>
    typeof window !== 'undefined' ? resolveRouteFromPathname(window.location.pathname) : 'home'
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-studio-theme', studioTheme);
    try {
      window.localStorage.setItem('latexap.studioTheme', studioTheme);
    } catch {
      // ignore
    }
  }, [studioTheme]);

  useEffect(() => {
    document.title =
      activeRoute === 'web'
        ? 'LaTeXaP-WeB — Online LaTeX3 Studio'
        : 'LaTeXaP — Modern Desktop & Web LaTeX3 Studio';
  }, [activeRoute]);

  useEffect(() => {
    const onPopState = () => {
      setActiveRoute(resolveRouteFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToWeb = useCallback(() => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/web') {
      window.history.pushState({}, '', '/web');
    }
    setActiveRoute('web');
  }, []);

  const navigateToHome = useCallback(() => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setActiveRoute('home');
  }, []);

  const toggleStudioTheme = useCallback(() => {
    setStudioTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  if (activeRoute === 'home') {
    return (
      <DesktopHomePage
        studioTheme={studioTheme}
        onToggleStudioTheme={toggleStudioTheme}
        onOpenWebApp={navigateToWeb}
      />
    );
  }

  return (
    <WorkspaceProvider>
      <StudioWorkspace
        studioTheme={studioTheme}
        onToggleStudioTheme={toggleStudioTheme}
        onBackToHome={navigateToHome}
      />
    </WorkspaceProvider>
  );
}

export default App;
