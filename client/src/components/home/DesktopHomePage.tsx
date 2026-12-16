import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  GitFork,
  Globe,
  HardDrive,
  Laptop,
  Loader2,
  Monitor,
  Moon,
  Package,
  RefreshCw,
  Sparkles,
  Star,
  Sun,
  Tag,
  Terminal,
} from 'lucide-react';
import type {
  DesktopAssetPlatform,
  DesktopOverviewResponse,
  DesktopRelease,
  DesktopReleaseAsset,
} from '@shared/types';
import { apiClient } from '../../services/apiClient';
import { MarkdownView } from './MarkdownView';

const DEFAULT_REPO_FULL_NAME = 'jameslloyd/LaTeXaP';
const DEFAULT_REPO_URL = `https://github.com/${DEFAULT_REPO_FULL_NAME}`;
const QUICK_INSTALL_CMD = `curl -fsSL -o /tmp/LaTeXaP.zip https://github.com/jameslloyd/LaTeXaP/releases/latest/download/LaTeXaP-macOS.zip && ditto -x -k /tmp/LaTeXaP.zip /Applications && xattr -cr /Applications/LaTeXaP.app && rm -f /tmp/LaTeXaP.zip && open /Applications/LaTeXaP.app`;

export interface DesktopHomePageProps {
  studioTheme: 'light' | 'dark';
  onToggleStudioTheme: () => void;
  onOpenWebApp: () => void;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function formatDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatTimestamp(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function platformLabel(platform: DesktopAssetPlatform): string {
  switch (platform) {
    case 'macos':
      return 'macOS';
    case 'windows':
      return 'Windows';
    case 'linux':
      return 'Linux';
    default:
      return 'Download';
  }
}

function PlatformIcon({ platform, size = 15 }: { platform: DesktopAssetPlatform; size?: number }): React.ReactElement {
  switch (platform) {
    case 'macos':
      return <Laptop size={size} aria-hidden="true" />;
    case 'windows':
      return <Monitor size={size} aria-hidden="true" />;
    case 'linux':
      return <Terminal size={size} aria-hidden="true" />;
    default:
      return <Package size={size} aria-hidden="true" />;
  }
}

function scrollToSection(id: string): void {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

export const DesktopHomePage: React.FC<DesktopHomePageProps> = ({
  studioTheme,
  onToggleStudioTheme,
  onOpenWebApp,
}) => {
  const [overview, setOverview] = useState<DesktopOverviewResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [iconFailed, setIconFailed] = useState<boolean>(false);
  const [copiedQuickInstall, setCopiedQuickInstall] = useState<boolean>(false);
  const [expandedReleaseIds, setExpandedReleaseIds] = useState<Record<number, boolean>>({});
  const [showAllLatestAssets, setShowAllLatestAssets] = useState<boolean>(false);

  const loadOverview = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setFetchError(null);
    try {
      const data = await apiClient.getDesktopOverview(forceRefresh);
      setOverview(data);
    } catch (err) {
      setFetchError(
        err instanceof Error
          ? err.message
          : 'Unable to load latest GitHub releases and README.md right now.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview(false);
  }, [loadOverview]);

  const repoFullName = overview?.repo.fullName || DEFAULT_REPO_FULL_NAME;
  const repoUrl = overview?.repo.htmlUrl || DEFAULT_REPO_URL;
  const defaultBranch = overview?.repo.defaultBranch || 'main';
  const latestRelease = overview?.latestRelease ?? null;
  const previousReleases = useMemo<DesktopRelease[]>(() => {
    if (!overview) return [];
    if (!latestRelease) return overview.releases;
    return overview.releases.filter((r) => r.id !== latestRelease.id);
  }, [overview, latestRelease]);

  const markdownContext = useMemo(
    () => ({ repoFullName, defaultBranch }),
    [repoFullName, defaultBranch]
  );

  const primaryMacAsset = useMemo<DesktopReleaseAsset | null>(
    () =>
      latestRelease?.assets.find((a) => a.platform === 'macos' && a.isPrimary) ??
      latestRelease?.assets.find((a) => a.platform === 'macos') ??
      null,
    [latestRelease]
  );

  const primaryWinAsset = useMemo<DesktopReleaseAsset | null>(
    () =>
      latestRelease?.assets.find((a) => a.platform === 'windows' && a.isPrimary) ??
      latestRelease?.assets.find((a) => a.platform === 'windows') ??
      null,
    [latestRelease]
  );

  const primaryLinuxAsset = useMemo<DesktopReleaseAsset | null>(
    () =>
      latestRelease?.assets.find((a) => a.platform === 'linux' && a.isPrimary) ??
      latestRelease?.assets.find((a) => a.platform === 'linux') ??
      null,
    [latestRelease]
  );

  const visibleLatestAssets = useMemo<DesktopReleaseAsset[]>(() => {
    if (!latestRelease) return [];
    if (showAllLatestAssets) return latestRelease.assets;
    const primaries = latestRelease.assets.filter((a) => a.isPrimary);
    return primaries.length > 0 ? primaries : latestRelease.assets;
  }, [latestRelease, showAllLatestAssets]);

  const hasExtraLatestAssets = Boolean(
    latestRelease && latestRelease.assets.length > visibleLatestAssets.length
  );

  const toggleReleaseExpanded = (releaseId: number) => {
    setExpandedReleaseIds((prev) => ({ ...prev, [releaseId]: !prev[releaseId] }));
  };

  const handleCopyQuickInstall = async () => {
    try {
      await navigator.clipboard.writeText(QUICK_INSTALL_CMD);
      setCopiedQuickInstall(true);
      window.setTimeout(() => setCopiedQuickInstall(false), 1800);
    } catch {
      // Ignore clipboard failures in unsupported browsers
    }
  };

  return (
    <div className="desktop-home-shell" id="home-top">
      <a href="#home-main-content" className="skip-link">
        Skip to content
      </a>

      {/* Sticky Top Navigation Bar */}
      <header className="home-topbar" role="banner">
        <div className="home-topbar__inner">
          <div className="home-topbar__left">
            <a
              href="#home-top"
              className="home-brand"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('home-top');
              }}
            >
              <span className="toolbar-brand__mark home-brand__mark" aria-hidden="true">
                TeX
              </span>
              <span className="home-brand__name">LaTeXaP</span>
              {latestRelease && (
                <span className="brand-ver home-brand__ver">{latestRelease.tagName}</span>
              )}
            </a>

            <nav className="home-nav" aria-label="Primary navigation">
              <button
                type="button"
                className="home-nav__item is-active"
                onClick={() => scrollToSection('home-top')}
              >
                Overview
              </button>
              <button
                type="button"
                className="home-nav__item"
                onClick={() => scrollToSection('releases')}
              >
                Releases
              </button>
              <button
                type="button"
                className="home-nav__item"
                onClick={() => scrollToSection('readme')}
              >
                README
              </button>
              <a
                href="/web"
                className="home-nav__item home-nav__item--web"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onOpenWebApp();
                }}
              >
                <Globe size={14} aria-hidden="true" />
                <span>Web Version</span>
              </a>
              <a
                href={repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="home-nav__item"
              >
                <span>GitHub</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            </nav>
          </div>

          <div className="home-topbar__right">
            <button
              type="button"
              className="btn btn-icon btn-sm btn-ghost"
              aria-label={`Switch theme to ${studioTheme === 'dark' ? 'light' : 'dark'}`}
              title={`Theme: ${studioTheme === 'dark' ? 'Dark' : 'Light'}`}
              onClick={onToggleStudioTheme}
            >
              {studioTheme === 'dark' ? (
                <Sun size={15} aria-hidden="true" />
              ) : (
                <Moon size={15} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main id="home-main-content" className="home-main">
        {/* Hero Section */}
        <section className="home-hero" aria-labelledby="home-hero-title">
          <div className="home-container home-hero__grid">
            <div className="home-hero__copy">
              <div className="home-hero__eyebrow">
                <span className="badge badge-info">
                  <Sparkles size={11} aria-hidden="true" />
                  Desktop LaTeX3 Studio
                </span>
                {latestRelease && (
                  <span className="badge badge-success">
                    <Tag size={11} aria-hidden="true" />
                    Latest: {latestRelease.tagName}
                  </span>
                )}
              </div>

              <div className="home-hero__title-row">
                {overview?.repo.iconUrl && !iconFailed ? (
                  <img
                    src={overview.repo.iconUrl}
                    alt="LaTeXaP Desktop App Icon"
                    className="home-hero__icon"
                    width={64}
                    height={64}
                    onError={() => setIconFailed(true)}
                  />
                ) : (
                  <div className="toolbar-brand__mark home-hero__icon-fallback" aria-hidden="true">
                    TeX
                  </div>
                )}
                <div>
                  <h1 id="home-hero-title" className="home-hero__title">
                    LaTeXaP
                  </h1>
                  <p className="home-hero__subtitle">
                    Modern Desktop LaTeX3 (<code>expl3</code> + <code>xparse</code>) &amp; Academic Paper Studio
                  </p>
                </div>
              </div>

              <p className="home-hero__lead">
                Native macOS (Swift &amp; SwiftUI) and Windows (Tauri) desktop studio with an embedded{' '}
                <strong>Tectonic</strong> engine, bidirectional SyncTeX, Office-style collapsible ribbon bar,
                citation manager, and GitHub multi-project sync—with zero TeX Live setup required.
              </p>

              {/* Primary Download Buttons */}
              <div className="home-hero__actions">
                <a
                  href={primaryMacAsset?.downloadUrl ?? `${repoUrl}/releases/latest`}
                  className="btn btn-primary home-cta-btn"
                  target={primaryMacAsset ? undefined : '_blank'}
                  rel={primaryMacAsset ? undefined : 'noopener noreferrer'}
                >
                  <Laptop size={16} aria-hidden="true" />
                  <span>
                    Download for macOS
                    {primaryMacAsset ? ` (${formatBytes(primaryMacAsset.sizeBytes)})` : ''}
                  </span>
                  <Download size={14} aria-hidden="true" />
                </a>

                <a
                  href={primaryWinAsset?.downloadUrl ?? `${repoUrl}/releases/latest`}
                  className="btn home-cta-btn home-cta-btn--secondary"
                  target={primaryWinAsset ? undefined : '_blank'}
                  rel={primaryWinAsset ? undefined : 'noopener noreferrer'}
                >
                  <Monitor size={16} aria-hidden="true" />
                  <span>
                    Download for Windows
                    {primaryWinAsset ? ` (${formatBytes(primaryWinAsset.sizeBytes)})` : ''}
                  </span>
                  <Download size={14} aria-hidden="true" />
                </a>

                {primaryLinuxAsset && (
                  <a
                    href={primaryLinuxAsset.downloadUrl}
                    className="btn home-cta-btn home-cta-btn--secondary"
                  >
                    <Terminal size={16} aria-hidden="true" />
                    <span>
                      Download for Linux ({formatBytes(primaryLinuxAsset.sizeBytes)})
                    </span>
                    <Download size={14} aria-hidden="true" />
                  </a>
                )}

                <a
                  href="/web"
                  className="btn home-cta-btn home-cta-btn--web"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    onOpenWebApp();
                  }}
                >
                  <Globe size={15} aria-hidden="true" />
                  <span>Launch Web Version</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </div>

              {/* Repo Metadata Stats */}
              <div className="home-stats" aria-label="Repository statistics">
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="home-stat-pill"
                >
                  <FileCode2 size={13} aria-hidden="true" />
                  <span>{repoFullName}</span>
                </a>
                {overview && (
                  <>
                    <span className="home-stat-pill">
                      <Star size={13} aria-hidden="true" />
                      <span>{overview.repo.stars.toLocaleString()} Stars</span>
                    </span>
                    <span className="home-stat-pill">
                      <Download size={13} aria-hidden="true" />
                      <span>{overview.totalDownloads.toLocaleString()} Downloads</span>
                    </span>
                    {overview.repo.forks > 0 && (
                      <span className="home-stat-pill">
                        <GitFork size={13} aria-hidden="true" />
                        <span>{overview.repo.forks.toLocaleString()} Forks</span>
                      </span>
                    )}
                    {latestRelease?.publishedAt && (
                      <span className="home-stat-pill">
                        <Calendar size={13} aria-hidden="true" />
                        <span>Released {formatDate(latestRelease.publishedAt)}</span>
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Quick Install Card */}
            <aside className="home-quick-install" aria-label="Quick macOS Terminal Install">
              <div className="home-quick-install__header">
                <div className="home-quick-install__title">
                  <Terminal size={14} aria-hidden="true" />
                  <span>Quick Install (macOS Terminal)</span>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => void handleCopyQuickInstall()}
                  aria-label="Copy macOS Terminal install command"
                >
                  {copiedQuickInstall ? (
                    <>
                      <Check size={12} aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy size={12} aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="home-quick-install__code">
                <code>{`curl -fsSL -o /tmp/LaTeXaP.zip \\
  https://github.com/jameslloyd/LaTeXaP/releases/latest/download/LaTeXaP-macOS.zip
ditto -x -k /tmp/LaTeXaP.zip /Applications
xattr -cr /Applications/LaTeXaP.app
rm -f /tmp/LaTeXaP.zip && open /Applications/LaTeXaP.app`}</code>
              </pre>
              <div className="home-quick-install__footer">
                <span>Includes embedded Tectonic engine — no MacTeX or Gatekeeper prompt.</span>
                <button
                  type="button"
                  className="home-inline-link"
                  onClick={() => scrollToSection('releases')}
                >
                  All installers ↓
                </button>
              </div>
            </aside>
          </div>
        </section>

        {/* Non-blocking Warning / Error Notice */}
        {(fetchError || overview?.error) && (
          <div className="home-container">
            <div className="home-notice home-notice--warning" role="alert">
              <div className="home-notice__body">
                <AlertTriangle size={16} aria-hidden="true" />
                <span>
                  {fetchError ?? overview?.error}
                  {overview?.stale ? ' Showing cached GitHub snapshot.' : ''}
                </span>
              </div>
              <div className="home-notice__actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void loadOverview(true)}
                  disabled={refreshing}
                >
                  <RefreshCw size={12} className={refreshing ? 'spin-icon' : undefined} aria-hidden="true" />
                  Retry
                </button>
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-sm"
                >
                  Open on GitHub
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading && !overview && (
          <section className="home-section">
            <div className="home-container">
              <div className="home-loading-card" role="status" aria-live="polite">
                <Loader2 size={24} className="spin-icon" color="var(--accent-text)" aria-hidden="true" />
                <div>
                  <div style={{ fontWeight: 600 }}>Loading releases and README.md from GitHub...</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    Fetching live details from {DEFAULT_REPO_FULL_NAME}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Releases Section */}
        {overview && (
          <section id="releases" className="home-section" aria-labelledby="releases-heading">
            <div className="home-container">
              <div className="home-section__header">
                <div>
                  <h2 id="releases-heading" className="home-section__title">
                    <Tag size={19} aria-hidden="true" />
                    Desktop Releases
                  </h2>
                  <p className="home-section__desc">
                    Live release details, changelogs, and installers synced directly from{' '}
                    <a
                      href={`${repoUrl}/releases`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="md-link"
                    >
                      {repoFullName}/releases
                    </a>
                    .
                  </p>
                </div>

                <div className="home-section__actions">
                  {overview.fetchedAt && (
                    <span className="home-sync-meta">
                      Synced {formatTimestamp(overview.fetchedAt)}
                    </span>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void loadOverview(true)}
                    disabled={refreshing}
                    title="Refresh releases and README from GitHub"
                  >
                    <RefreshCw size={12} className={refreshing ? 'spin-icon' : undefined} aria-hidden="true" />
                    {refreshing ? 'Refreshing...' : 'Refresh'}
                  </button>
                  <a
                    href={`${repoUrl}/releases`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm"
                  >
                    All Releases
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                </div>
              </div>

              {latestRelease ? (
                <article className="release-card release-card--featured" aria-label={`Latest release ${latestRelease.tagName}`}>
                  <div className="release-card__header">
                    <div className="release-card__title-group">
                      <div className="release-card__badges">
                        <span className="badge badge-success">Latest Release</span>
                        <span className="badge badge-info">{latestRelease.tagName}</span>
                        {latestRelease.prerelease && (
                          <span className="badge badge-warning">Pre-release</span>
                        )}
                      </div>
                      <h3 className="release-card__title">{latestRelease.name}</h3>
                    </div>

                    <div className="release-card__meta">
                      {latestRelease.publishedAt && (
                        <span className="release-card__date">
                          <Calendar size={13} aria-hidden="true" />
                          {formatDate(latestRelease.publishedAt)}
                        </span>
                      )}
                      <a
                        href={latestRelease.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-sm"
                      >
                        Release Page
                        <ExternalLink size={12} aria-hidden="true" />
                      </a>
                    </div>
                  </div>

                  {/* Downloadable Assets */}
                  {latestRelease.assets.length > 0 && (
                    <div className="release-assets">
                      <div className="release-assets__header">
                        <span className="release-assets__label">
                          <Download size={13} aria-hidden="true" />
                          Installers &amp; Packages ({latestRelease.assets.length})
                        </span>
                        {(hasExtraLatestAssets || showAllLatestAssets) && (
                          <button
                            type="button"
                            className="home-inline-link"
                            onClick={() => setShowAllLatestAssets((prev) => !prev)}
                          >
                            {showAllLatestAssets
                              ? 'Show recommended only'
                              : `Show all ${latestRelease.assets.length} assets`}
                          </button>
                        )}
                      </div>

                      <div className="release-assets__grid">
                        {visibleLatestAssets.map((asset) => (
                          <a
                            key={asset.id}
                            href={asset.downloadUrl}
                            className={`asset-card ${asset.isPrimary ? 'is-primary' : ''}`}
                          >
                            <div className="asset-card__icon">
                              <PlatformIcon platform={asset.platform} size={18} />
                            </div>
                            <div className="asset-card__info">
                              <div className="asset-card__name" title={asset.name}>
                                {asset.name}
                              </div>
                              <div className="asset-card__meta">
                                <span>{platformLabel(asset.platform)}</span>
                                <span>•</span>
                                <span>
                                  <HardDrive size={11} aria-hidden="true" /> {formatBytes(asset.sizeBytes)}
                                </span>
                                {asset.downloadCount > 0 && (
                                  <>
                                    <span>•</span>
                                    <span>{asset.downloadCount.toLocaleString()} dl</span>
                                  </>
                                )}
                              </div>
                            </div>
                            <div className="asset-card__action">
                              {asset.isPrimary && (
                                <span className="badge badge-info">Recommended</span>
                              )}
                              <Download size={15} aria-hidden="true" />
                            </div>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Release Notes Markdown */}
                  {latestRelease.body.trim() && (
                    <div className="release-notes">
                      <div className="release-notes__label">What&apos;s New in {latestRelease.tagName}</div>
                      <MarkdownView
                        markdown={latestRelease.body}
                        context={markdownContext}
                        className="md-body--compact"
                      />
                    </div>
                  )}
                </article>
              ) : (
                <div className="home-empty-card">
                  No published GitHub releases were returned. Visit{' '}
                  <a href={`${repoUrl}/releases`} target="_blank" rel="noopener noreferrer" className="md-link">
                    GitHub Releases
                  </a>{' '}
                  directly.
                </div>
              )}

              {/* Previous Releases Accordion */}
              {previousReleases.length > 0 && (
                <div className="previous-releases">
                  <h3 className="previous-releases__heading">Previous Releases</h3>
                  <div className="previous-releases__list">
                    {previousReleases.map((release) => {
                      const isExpanded = Boolean(expandedReleaseIds[release.id]);
                      return (
                        <div key={release.id} className="release-accordion">
                          <button
                            type="button"
                            className="release-accordion__trigger"
                            aria-expanded={isExpanded}
                            onClick={() => toggleReleaseExpanded(release.id)}
                          >
                            <div className="release-accordion__left">
                              {isExpanded ? (
                                <ChevronDown size={15} aria-hidden="true" />
                              ) : (
                                <ChevronRight size={15} aria-hidden="true" />
                              )}
                              <span className="badge badge-neutral">{release.tagName}</span>
                              <span className="release-accordion__name">{release.name}</span>
                            </div>
                            <div className="release-accordion__right">
                              <span className="release-accordion__meta">
                                {release.assets.length} asset{release.assets.length === 1 ? '' : 's'}
                              </span>
                              {release.publishedAt && (
                                <span className="release-accordion__date">
                                  {formatDate(release.publishedAt)}
                                </span>
                              )}
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="release-accordion__body">
                              {release.assets.length > 0 && (
                                <div className="release-accordion__assets">
                                  {release.assets.map((asset) => (
                                    <a
                                      key={asset.id}
                                      href={asset.downloadUrl}
                                      className="btn btn-sm"
                                      title={`Download ${asset.name} (${formatBytes(asset.sizeBytes)})`}
                                    >
                                      <PlatformIcon platform={asset.platform} size={12} />
                                      <span>{asset.name}</span>
                                      <span style={{ color: 'var(--text-muted)' }}>
                                        ({formatBytes(asset.sizeBytes)})
                                      </span>
                                    </a>
                                  ))}
                                  <a
                                    href={release.htmlUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn btn-ghost btn-sm"
                                  >
                                    GitHub Tag
                                    <ExternalLink size={11} aria-hidden="true" />
                                  </a>
                                </div>
                              )}
                              {release.body.trim() && (
                                <MarkdownView
                                  markdown={release.body}
                                  context={markdownContext}
                                  className="md-body--compact"
                                />
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* README.md Section */}
        {overview && overview.readmeMarkdown.trim() && (
          <section id="readme" className="home-section" aria-labelledby="readme-heading">
            <div className="home-container">
              <div className="readme-shell">
                <div className="readme-shell__header">
                  <div className="readme-shell__title-wrap">
                    <BookOpen size={16} aria-hidden="true" />
                    <h2 id="readme-heading" className="readme-shell__title">
                      README.md
                    </h2>
                    <span className="readme-shell__path">
                      {repoFullName} ({defaultBranch})
                    </span>
                  </div>
                  <div className="readme-shell__actions">
                    <a
                      href={overview.readmeHtmlUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm"
                    >
                      View on GitHub
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  </div>
                </div>

                <div className="readme-shell__content">
                  <MarkdownView markdown={overview.readmeMarkdown} context={markdownContext} />
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="home-footer">
        <div className="home-container home-footer__inner">
          <div className="home-footer__brand">
            <span className="toolbar-brand__mark home-brand__mark" aria-hidden="true">
              TeX
            </span>
            <span>
              <strong>LaTeXaP</strong> — Modern LaTeX3 Studio for macOS, Windows &amp; Web
            </span>
          </div>
          <div className="home-footer__links">
            <a href={repoUrl} target="_blank" rel="noopener noreferrer" className="home-footer__link">
              GitHub Repository
            </a>
            <a
              href={`${repoUrl}/releases`}
              target="_blank"
              rel="noopener noreferrer"
              className="home-footer__link"
            >
              Releases
            </a>
            <a
              href="/web"
              className="home-footer__link home-footer__link--accent"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onOpenWebApp();
              }}
            >
              Open Web Version →
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
