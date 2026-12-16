import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import {
  parseGithubMarkdown,
  resolveGithubUrl,
  slugifyHeading,
} from '../client/src/services/githubMarkdown.js';
import { createApp } from '../server/app.js';
import { loadConfig } from '../server/config.js';
import {
  classifyAssetPlatform,
  GithubDesktopService,
} from '../server/services/githubDesktopService.js';
import { LocalStorageProvider } from '../server/services/storage/localStorageProvider.js';

const tempDirs: string[] = [];

async function makeTempStorage(): Promise<LocalStorageProvider> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'latexap-desktop-test-'));
  tempDirs.push(dir);
  return new LocalStorageProvider(dir);
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((d) => fs.rm(d, { recursive: true, force: true })));
});

function createMockResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('Desktop Home GitHub API & Markdown Renderer', () => {
  it('exposes public GET /api/desktop/overview with releases, platform-classified assets, and README.md', async () => {
    const storage = await makeTempStorage();
    let fetchCalls = 0;

    const mockFetch: typeof fetch = async (input) => {
      fetchCalls += 1;
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

      if (url === 'https://api.github.com/repos/jameslloyd/LaTeXaP') {
        return createMockResponse(
          JSON.stringify({
            name: 'LaTeXaP',
            full_name: 'jameslloyd/LaTeXaP',
            description: 'LaTeX3 Editor',
            html_url: 'https://github.com/jameslloyd/LaTeXaP',
            default_branch: 'main',
            stargazers_count: 42,
            forks_count: 5,
            open_issues_count: 2,
            license: { spdx_id: 'MIT', name: 'MIT License' },
            updated_at: '2026-12-15T21:40:00Z',
            owner: { login: 'jameslloyd' },
          })
        );
      }

      if (url.startsWith('https://api.github.com/repos/jameslloyd/LaTeXaP/releases')) {
        return createMockResponse(
          JSON.stringify([
            {
              id: 100,
              tag_name: 'v0.4.0',
              name: 'LaTeXaP v0.4.0 — Ribbon Bar',
              body: '### Added\n- Collapsible ribbon bar',
              html_url: 'https://github.com/jameslloyd/LaTeXaP/releases/tag/v0.4.0',
              published_at: '2026-12-15T21:34:51Z',
              prerelease: false,
              draft: false,
              assets: [
                {
                  id: 1,
                  name: 'LaTeXaP-macOS.zip',
                  size: 25546785,
                  download_count: 10,
                  content_type: 'application/zip',
                  browser_download_url:
                    'https://github.com/jameslloyd/LaTeXaP/releases/download/v0.4.0/LaTeXaP-macOS.zip',
                },
                {
                  id: 2,
                  name: 'LaTeXaP-v0.4.0-macOS.zip',
                  size: 25546785,
                  download_count: 4,
                  content_type: 'application/zip',
                  browser_download_url:
                    'https://github.com/jameslloyd/LaTeXaP/releases/download/v0.4.0/LaTeXaP-v0.4.0-macOS.zip',
                },
                {
                  id: 3,
                  name: 'LaTeXaP-Windows-x64-Setup.exe',
                  size: 17943543,
                  download_count: 7,
                  content_type: 'application/x-msdownload',
                  browser_download_url:
                    'https://github.com/jameslloyd/LaTeXaP/releases/download/v0.4.0/LaTeXaP-Windows-x64-Setup.exe',
                },
              ],
            },
            {
              id: 99,
              tag_name: 'v0.4.1-draft',
              name: 'Draft release should be filtered',
              body: '',
              draft: true,
              prerelease: false,
              assets: [],
            },
          ])
        );
      }

      if (url === 'https://api.github.com/repos/jameslloyd/LaTeXaP/readme') {
        return new Response('# LaTeXaP\n\n![Workspace](docs/screenshots/01.png)\n', {
          status: 200,
          headers: { 'content-type': 'text/plain' },
        });
      }

      return new Response('Not Found', { status: 404 });
    };

    const config = {
      ...loadConfig(),
      nodeEnv: 'test',
      isProduction: false,
      desktopGithubRepo: 'jameslloyd/LaTeXaP',
      jwtSecret: 'test-jwt-secret-key-at-least-32-bytes-long',
    };

    const { app } = createApp({
      config,
      storageProvider: storage,
      desktopFetch: mockFetch,
    });

    // Public route — no authentication cookie required
    const res1 = await request(app).get('/api/desktop/overview');
    expect(res1.status).toBe(200);
    expect(res1.body.repo.fullName).toBe('jameslloyd/LaTeXaP');
    expect(res1.body.repo.stars).toBe(42);
    expect(res1.body.repo.license).toBe('MIT');
    expect(res1.body.releases).toHaveLength(1);
    expect(res1.body.latestRelease.tagName).toBe('v0.4.0');
    expect(res1.body.totalDownloads).toBe(21);
    expect(res1.body.readmeMarkdown).toContain('docs/screenshots/01.png');
    expect(res1.body.stale).toBe(false);

    const macPrimary = res1.body.latestRelease.assets.find(
      (a: { name: string }) => a.name === 'LaTeXaP-macOS.zip'
    );
    const macVersioned = res1.body.latestRelease.assets.find(
      (a: { name: string }) => a.name === 'LaTeXaP-v0.4.0-macOS.zip'
    );
    const winPrimary = res1.body.latestRelease.assets.find(
      (a: { name: string }) => a.name === 'LaTeXaP-Windows-x64-Setup.exe'
    );
    expect(macPrimary.platform).toBe('macos');
    expect(macPrimary.isPrimary).toBe(true);
    expect(macVersioned.isPrimary).toBe(false);
    expect(winPrimary.platform).toBe('windows');
    expect(winPrimary.isPrimary).toBe(true);

    // Cached second call should not re-hit GitHub
    const callsAfterFirst = fetchCalls;
    const res2 = await request(app).get('/api/desktop/overview');
    expect(res2.status).toBe(200);
    expect(fetchCalls).toBe(callsAfterFirst);
  });

  it('serves stale cached desktop data when a subsequent GitHub refresh fails', async () => {
    let now = 1_700_000_000_000;
    let shouldFail = false;

    const service = new GithubDesktopService({
      repoFullName: 'jameslloyd/LaTeXaP',
      cacheTtlMs: 60_000,
      minRefreshIntervalMs: 10_000,
      nowFn: () => now,
      fetchFn: async (input) => {
        if (shouldFail) {
          return new Response('Rate limit exceeded', { status: 403 });
        }
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.endsWith('/readme')) {
          return new Response('# Cached README', { status: 200 });
        }
        if (url.includes('/releases')) {
          return createMockResponse(JSON.stringify([]));
        }
        return createMockResponse(JSON.stringify({ full_name: 'jameslloyd/LaTeXaP', default_branch: 'main' }));
      },
    });

    const first = await service.getOverview();
    expect(first.stale).toBe(false);
    expect(first.readmeMarkdown).toBe('# Cached README');

    // Advance past TTL and simulate GitHub outage
    now += 120_000;
    shouldFail = true;

    const fallback = await service.getOverview();
    expect(fallback.stale).toBe(true);
    expect(fallback.readmeMarkdown).toBe('# Cached README');
    expect(fallback.error).toBeTruthy();
  });

  it('classifies release assets by OS platform', () => {
    expect(classifyAssetPlatform('LaTeXaP-macOS.zip')).toBe('macos');
    expect(classifyAssetPlatform('LaTeXaP.dmg')).toBe('macos');
    expect(classifyAssetPlatform('LaTeXaP-Windows-x64-Setup.exe')).toBe('windows');
    expect(classifyAssetPlatform('LaTeXaP-x86_64.AppImage')).toBe('linux');
    expect(classifyAssetPlatform('SHA256SUMS.txt')).toBe('other');
  });

  it('parses GitHub README markdown, resolves relative URLs, preserves anchors, and blocks unsafe schemes', () => {
    const ctx = { repoFullName: 'jameslloyd/LaTeXaP', defaultBranch: 'main' };

    expect(resolveGithubUrl('docs/screenshots/01.png', ctx, 'image')).toBe(
      'https://raw.githubusercontent.com/jameslloyd/LaTeXaP/main/docs/screenshots/01.png'
    );
    expect(resolveGithubUrl('docs/quick-start-guide.md', ctx, 'link')).toBe(
      'https://github.com/jameslloyd/LaTeXaP/blob/main/docs/quick-start-guide.md'
    );
    expect(resolveGithubUrl('#quick-install', ctx, 'link')).toBe('#quick-install');
    expect(resolveGithubUrl('javascript:alert(1)', ctx, 'link')).toBeNull();
    expect(slugifyHeading('Option 1: Install via Terminal')).toBe('option-1-install-via-terminal');

    const sampleReadme = `<p align="center">
  <img src="Resources/AppIcon-1024.png" width="136" alt="LaTeXaP Icon" />
</p>

<h1 align="center">LaTeXaP — Modern macOS LaTeX3 Studio</h1>

<a id="quick-install"></a>
## Installation

1. **Download** from [GitHub Releases](https://github.com/jameslloyd/LaTeXaP/releases/latest)
   \`\`\`bash
   xattr -cr /Applications/LaTeXaP.app
   \`\`\`

![Workspace](docs/screenshots/01-latex3-studio-workspace.png)
`;

    const blocks = parseGithubMarkdown(sampleReadme, ctx);
    expect(blocks.some((b) => b.type === 'anchor' && b.id === 'quick-install')).toBe(true);

    const h1 = blocks.find((b) => b.type === 'heading' && b.level === 1);
    expect(h1 && h1.type === 'heading' ? h1.align : undefined).toBe('center');

    const iconPara = blocks[0];
    expect(iconPara.type).toBe('paragraph');
    if (iconPara.type === 'paragraph') {
      const img = iconPara.inlines.find((n) => n.type === 'image');
      expect(img && img.type === 'image' ? img.src : '').toBe(
        'https://raw.githubusercontent.com/jameslloyd/LaTeXaP/main/Resources/AppIcon-1024.png'
      );
      expect(img && img.type === 'image' ? img.width : undefined).toBe(136);
    }

    const listBlock = blocks.find((b) => b.type === 'list');
    expect(listBlock?.type).toBe('list');
    if (listBlock && listBlock.type === 'list') {
      expect(listBlock.ordered).toBe(true);
      expect(listBlock.items[0].blocks.some((b) => b.type === 'code')).toBe(true);
    }
  });
});
