export type DesktopAssetPlatform = 'macos' | 'windows' | 'linux' | 'other';

export interface DesktopRepoInfo {
  owner: string;
  name: string;
  fullName: string;
  description: string;
  htmlUrl: string;
  defaultBranch: string;
  stars: number;
  forks: number;
  openIssues: number;
  license: string | null;
  updatedAt: string;
  iconUrl: string;
}

export interface DesktopReleaseAsset {
  id: number;
  name: string;
  sizeBytes: number;
  downloadCount: number;
  contentType: string;
  downloadUrl: string;
  platform: DesktopAssetPlatform;
  isPrimary: boolean;
}

export interface DesktopRelease {
  id: number;
  tagName: string;
  name: string;
  body: string;
  htmlUrl: string;
  publishedAt: string;
  prerelease: boolean;
  draft: boolean;
  assets: DesktopReleaseAsset[];
}

export interface DesktopOverviewResponse {
  repo: DesktopRepoInfo;
  latestRelease: DesktopRelease | null;
  releases: DesktopRelease[];
  totalDownloads: number;
  readmeMarkdown: string;
  readmeHtmlUrl: string;
  fetchedAt: string;
  stale: boolean;
  error?: string;
}
