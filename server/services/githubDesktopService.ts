import type {
  DesktopAssetPlatform,
  DesktopOverviewResponse,
  DesktopRelease,
  DesktopReleaseAsset,
  DesktopRepoInfo,
} from '../../shared/types/desktop.js';
import { HttpError } from '../middleware/errorMiddleware.js';
import type { FetchImpl } from './citationProxyService.js';

const ALLOWED_GITHUB_HOSTS = new Set(['api.github.com', 'raw.githubusercontent.com']);
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 8000;
const DEFAULT_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MIN_REFRESH_INTERVAL_MS = 30 * 1000; // 30 seconds

export interface GithubDesktopServiceOptions {
  repoFullName?: string;
  githubToken?: string | null;
  fetchFn?: FetchImpl;
  cacheTtlMs?: number;
  minRefreshIntervalMs?: number;
  nowFn?: () => number;
}

interface RawGithubRepo {
  name?: string;
  full_name?: string;
  description?: string | null;
  html_url?: string;
  default_branch?: string;
  stargazers_count?: number;
  forks_count?: number;
  open_issues_count?: number;
  license?: { spdx_id?: string | null; name?: string | null } | null;
  updated_at?: string;
  owner?: { login?: string };
}

interface RawGithubAsset {
  id?: number;
  name?: string;
  size?: number;
  download_count?: number;
  content_type?: string;
  browser_download_url?: string;
}

interface RawGithubRelease {
  id?: number;
  tag_name?: string;
  name?: string | null;
  body?: string | null;
  html_url?: string;
  published_at?: string | null;
  created_at?: string | null;
  prerelease?: boolean;
  draft?: boolean;
  assets?: RawGithubAsset[];
}

export function classifyAssetPlatform(name: string): DesktopAssetPlatform {
  const lower = name.toLowerCase();
  if (lower.includes('macos') || lower.includes('darwin') || lower.includes('osx') || /\.(dmg|pkg)$/.test(lower)) {
    return 'macos';
  }
  if (lower.includes('windows') || lower.includes('win64') || lower.includes('win32') || /\.(exe|msi)$/.test(lower)) {
    return 'windows';
  }
  if (lower.includes('linux') || /\.(appimage|deb|rpm|tar\.gz|tar\.xz)$/.test(lower)) {
    return 'linux';
  }
  return 'other';
}

function isVersionedAssetName(name: string): boolean {
  return /(?:[-_.]v?\d+\.\d+(?:\.\d+)*)/i.test(name);
}

function mapReleaseAssets(rawAssets: RawGithubAsset[] | undefined): DesktopReleaseAsset[] {
  const mapped: DesktopReleaseAsset[] = (rawAssets ?? [])
    .filter((a): a is RawGithubAsset & { name: string; browser_download_url: string } =>
      Boolean(a && typeof a.name === 'string' && typeof a.browser_download_url === 'string')
    )
    .map((a, idx) => ({
      id: typeof a.id === 'number' ? a.id : idx + 1,
      name: a.name,
      sizeBytes: typeof a.size === 'number' ? a.size : 0,
      downloadCount: typeof a.download_count === 'number' ? a.download_count : 0,
      contentType: typeof a.content_type === 'string' ? a.content_type : 'application/octet-stream',
      downloadUrl: a.browser_download_url,
      platform: classifyAssetPlatform(a.name),
      isPrimary: false,
    }));

  // Pick one primary download asset per OS platform (preferring canonical unversioned filenames)
  const platforms: DesktopAssetPlatform[] = ['macos', 'windows', 'linux'];
  for (const platform of platforms) {
    const candidates = mapped.filter((a) => a.platform === platform);
    if (candidates.length === 0) continue;
    const canonical = candidates.find((a) => !isVersionedAssetName(a.name)) ?? candidates[0];
    canonical.isPrimary = true;
  }

  return mapped;
}

function mapRelease(raw: RawGithubRelease, idx: number, repoHtmlUrl: string): DesktopRelease {
  const tagName = typeof raw.tag_name === 'string' && raw.tag_name.trim() ? raw.tag_name.trim() : `release-${idx + 1}`;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : tagName;
  return {
    id: typeof raw.id === 'number' ? raw.id : idx + 1,
    tagName,
    name,
    body: typeof raw.body === 'string' ? raw.body : '',
    htmlUrl:
      typeof raw.html_url === 'string' && raw.html_url.startsWith('https://')
        ? raw.html_url
        : `${repoHtmlUrl}/releases/tag/${encodeURIComponent(tagName)}`,
    publishedAt: raw.published_at || raw.created_at || '',
    prerelease: Boolean(raw.prerelease),
    draft: Boolean(raw.draft),
    assets: mapReleaseAssets(raw.assets),
  };
}

export class GithubDesktopService {
  private readonly owner: string;
  private readonly repoName: string;
  private readonly fullName: string;
  private readonly githubToken: string | null;
  private readonly fetchFn: FetchImpl;
  private readonly cacheTtlMs: number;
  private readonly minRefreshIntervalMs: number;
  private readonly nowFn: () => number;

  private cached: { data: DesktopOverviewResponse; timestampMs: number } | null = null;
  private inflight: Promise<DesktopOverviewResponse> | null = null;

  constructor(options: GithubDesktopServiceOptions = {}) {
    const full = (options.repoFullName || 'jameslloyd/LaTeXaP').trim();
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(full)) {
      throw new Error(`Invalid GitHub repository identifier: ${full}`);
    }
    const [owner, repoName] = full.split('/');
    this.owner = owner;
    this.repoName = repoName;
    this.fullName = full;
    this.githubToken = options.githubToken?.trim() || null;
    this.fetchFn = options.fetchFn ?? fetch;
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.minRefreshIntervalMs = options.minRefreshIntervalMs ?? MIN_REFRESH_INTERVAL_MS;
    this.nowFn = options.nowFn ?? (() => Date.now());
  }

  private defaultRepoInfo(): DesktopRepoInfo {
    return {
      owner: this.owner,
      name: this.repoName,
      fullName: this.fullName,
      description: 'Modern Desktop LaTeX3 Studio',
      htmlUrl: `https://github.com/${this.fullName}`,
      defaultBranch: 'main',
      stars: 0,
      forks: 0,
      openIssues: 0,
      license: null,
      updatedAt: new Date(this.nowFn()).toISOString(),
      iconUrl: `https://raw.githubusercontent.com/${this.fullName}/main/Resources/AppIcon-1024.png`,
    };
  }

  private async safeFetchText(urlString: string, accept: string): Promise<string> {
    let parsed: URL;
    try {
      parsed = new URL(urlString);
    } catch {
      throw new HttpError(400, 'Invalid upstream URL', 'INVALID_UPSTREAM_URL');
    }
    if (parsed.protocol !== 'https:' || !ALLOWED_GITHUB_HOSTS.has(parsed.hostname)) {
      throw new HttpError(403, `Host '${parsed.hostname}' is not allowed`, 'HOST_NOT_ALLOWED');
    }

    const headers: Record<string, string> = {
      Accept: accept,
      'User-Agent': 'LaTeXaP-WeB/0.4.0 (+https://github.com/jameslloyd/LaTeXaP)',
    };
    if (parsed.hostname === 'api.github.com') {
      headers['X-GitHub-Api-Version'] = '2022-11-28';
      if (this.githubToken) {
        headers.Authorization = `Bearer ${this.githubToken}`;
      }
    }

    const res = await this.fetchFn(parsed.toString(), {
      method: 'GET',
      headers,
      redirect: 'follow',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!res.ok) {
      throw new HttpError(502, `GitHub API returned status ${res.status}`, 'GITHUB_UPSTREAM_ERROR');
    }

    const contentLenHeader = res.headers.get('content-length');
    if (contentLenHeader && Number(contentLenHeader) > MAX_RESPONSE_BYTES) {
      throw new HttpError(502, 'GitHub upstream response exceeds 2 MB safety limit', 'RESPONSE_TOO_LARGE');
    }

    if (!res.body) {
      const text = await res.text();
      if (Buffer.byteLength(text, 'utf8') > MAX_RESPONSE_BYTES) {
        throw new HttpError(502, 'GitHub upstream response exceeds 2 MB safety limit', 'RESPONSE_TOO_LARGE');
      }
      return text;
    }

    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > MAX_RESPONSE_BYTES) {
          await reader.cancel();
          throw new HttpError(502, 'GitHub upstream response exceeds 2 MB safety limit', 'RESPONSE_TOO_LARGE');
        }
        chunks.push(value);
      }
    }

    return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
  }

  private async fetchFromGithub(): Promise<DesktopOverviewResponse> {
    const baseApi = `https://api.github.com/repos/${this.owner}/${this.repoName}`;

    const [repoRes, releasesRes, readmeRes] = await Promise.allSettled([
      this.safeFetchText(baseApi, 'application/vnd.github+json'),
      this.safeFetchText(`${baseApi}/releases?per_page=10`, 'application/vnd.github+json'),
      this.safeFetchText(`${baseApi}/readme`, 'application/vnd.github.raw+json'),
    ]);

    let repo = this.defaultRepoInfo();
    const errors: string[] = [];

    if (repoRes.status === 'fulfilled') {
      const raw = JSON.parse(repoRes.value) as RawGithubRepo;
      const defaultBranch = raw.default_branch?.trim() || 'main';
      const licenseName =
        raw.license?.spdx_id && raw.license.spdx_id !== 'NOASSERTION'
          ? raw.license.spdx_id
          : raw.license?.name || null;
      repo = {
        owner: raw.owner?.login || this.owner,
        name: raw.name || this.repoName,
        fullName: raw.full_name || this.fullName,
        description: raw.description?.trim() || repo.description,
        htmlUrl: raw.html_url || repo.htmlUrl,
        defaultBranch,
        stars: typeof raw.stargazers_count === 'number' ? raw.stargazers_count : 0,
        forks: typeof raw.forks_count === 'number' ? raw.forks_count : 0,
        openIssues: typeof raw.open_issues_count === 'number' ? raw.open_issues_count : 0,
        license: licenseName,
        updatedAt: raw.updated_at || repo.updatedAt,
        iconUrl: `https://raw.githubusercontent.com/${this.fullName}/${encodeURIComponent(defaultBranch)}/Resources/AppIcon-1024.png`,
      };
    } else {
      errors.push('repository metadata');
    }

    let releases: DesktopRelease[] = [];
    if (releasesRes.status === 'fulfilled') {
      const rawReleases = JSON.parse(releasesRes.value) as RawGithubRelease[];
      if (Array.isArray(rawReleases)) {
        releases = rawReleases
          .filter((r) => !r.draft)
          .map((r, idx) => mapRelease(r, idx, repo.htmlUrl));
      }
    } else {
      errors.push('releases');
    }

    let readmeMarkdown = '';
    if (readmeRes.status === 'fulfilled') {
      readmeMarkdown = readmeRes.value;
    } else {
      // Secondary fallback: try raw.githubusercontent.com directly for README.md
      try {
        readmeMarkdown = await this.safeFetchText(
          `https://raw.githubusercontent.com/${this.owner}/${this.repoName}/${encodeURIComponent(repo.defaultBranch)}/README.md`,
          'text/plain'
        );
      } catch {
        errors.push('README.md');
      }
    }

    // If all three upstream requests failed, fail cleanly or fall back to stale cache in caller
    if (repoRes.status === 'rejected' && releasesRes.status === 'rejected' && !readmeMarkdown) {
      throw new HttpError(
        502,
        `Unable to reach GitHub for ${this.fullName}. Please try again shortly.`,
        'GITHUB_UNREACHABLE'
      );
    }

    const latestRelease = releases.find((r) => !r.prerelease) ?? releases[0] ?? null;
    const totalDownloads = releases.reduce(
      (sum, rel) => sum + rel.assets.reduce((aSum, asset) => aSum + asset.downloadCount, 0),
      0
    );

    return {
      repo,
      latestRelease,
      releases,
      totalDownloads,
      readmeMarkdown,
      readmeHtmlUrl: `${repo.htmlUrl}#readme`,
      fetchedAt: new Date(this.nowFn()).toISOString(),
      stale: false,
      ...(errors.length > 0 ? { error: `Partial GitHub fetch (${errors.join(', ')} unavailable)` } : {}),
    };
  }

  async getOverview(options: { forceRefresh?: boolean } = {}): Promise<DesktopOverviewResponse> {
    const now = this.nowFn();
    if (this.cached) {
      const ageMs = now - this.cached.timestampMs;
      const canRefresh = options.forceRefresh && ageMs >= this.minRefreshIntervalMs;
      if (!canRefresh && ageMs < this.cacheTtlMs) {
        return this.cached.data;
      }
    }

    if (!this.inflight) {
      this.inflight = this.fetchFromGithub()
        .then((data) => {
          this.cached = { data, timestampMs: this.nowFn() };
          return data;
        })
        .catch((err) => {
          if (this.cached) {
            return {
              ...this.cached.data,
              stale: true,
              error: err instanceof Error ? err.message : 'GitHub refresh failed; showing cached snapshot',
            };
          }
          throw err;
        })
        .finally(() => {
          this.inflight = null;
        });
    }

    return this.inflight;
  }
}
