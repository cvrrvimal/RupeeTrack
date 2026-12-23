export interface ReleaseManifest {
  appName: string;
  packageId: string;
  version: string;
  versionCode?: number;
  signed?: boolean;
  releasedAt?: string;
  apkFileName?: string;
  apkUrl: string;
  downloadPageUrl?: string;
  fileSizeBytes?: number;
  fileSizeLabel?: string;
  sha256?: string;
  notes?: string;
}

export const CURRENT_APP_VERSION = '2.0.0';
export const CURRENT_VERSION_CODE = 4;

/** Normalize a GitHub repo input like "https://github.com/user/repo" or "user/repo" into "user/repo". */
export function normalizeGithubRepo(input: string): string {
  const trimmed = input
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = trimmed.split('/').filter(Boolean);
  if (parts.length < 2) return '';
  const owner = parts[0];
  const repo = parts[1];
  if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) return '';
  return `${owner}/${repo}`;
}

export function getGitHubReleaseUrls(repoSlug: string): {
  apkUrl: string;
  manifestUrl: string;
  pagesUrl: string;
  releasesPageUrl: string;
} | null {
  const slug = normalizeGithubRepo(repoSlug);
  if (!slug) return null;
  const [owner, repo] = slug.split('/');
  return {
    apkUrl: `https://github.com/${slug}/releases/latest/download/RupeeTrack-release.apk`,
    manifestUrl: `https://github.com/${slug}/releases/latest/download/latest.json`,
    pagesUrl: `https://${owner}.github.io/${repo}/download.html`,
    releasesPageUrl: `https://github.com/${slug}/releases/latest`,
  };
}

/** Reads the GitHub repository slug baked into the build via VITE_GITHUB_REPO (if any). */
export function getEnvGithubRepo(): string {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    return normalizeGithubRepo(meta.env?.VITE_GITHUB_REPO || '');
  } catch {
    return '';
  }
}

export function getDefaultReleaseSettings(): {
  githubRepo?: string;
  apkDownloadUrl?: string;
  customShareUrl?: string;
  updateManifestUrl?: string;
} {
  const slug = getEnvGithubRepo();
  if (!slug) return {};
  const urls = getGitHubReleaseUrls(slug);
  if (!urls) return {};
  return {
    githubRepo: slug,
    apkDownloadUrl: urls.apkUrl,
    customShareUrl: urls.pagesUrl,
    updateManifestUrl: urls.manifestUrl,
  };
}

/** Returns true if candidate semver (e.g. "2.1.0") is strictly newer than current (e.g. "2.0.0"). */
export function isNewerVersion(candidate: string, current: string): boolean {
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const a = parse(candidate);
  const b = parse(current);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i += 1) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return false;
}

export function isSafeHttpUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (/^https:\/\//i.test(trimmed) || /^http:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export async function fetchReleaseManifest(url: string): Promise<ReleaseManifest | null> {
  const safe = isSafeHttpUrl(url);
  if (!safe) return null;
  const sep = safe.includes('?') ? '&' : '?';
  const res = await fetch(`${safe}${sep}t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return null;
  const data = (await res.json()) as Partial<ReleaseManifest>;
  if (!data || typeof data.version !== 'string') return null;
  return {
    appName: data.appName || 'RupeeTrack',
    packageId: data.packageId || 'com.rupeetrack.app',
    version: data.version.replace(/^v/i, ''),
    versionCode: data.versionCode,
    signed: data.signed,
    releasedAt: data.releasedAt,
    apkFileName: data.apkFileName,
    apkUrl: data.apkUrl || '',
    downloadPageUrl: data.downloadPageUrl,
    fileSizeBytes: data.fileSizeBytes,
    fileSizeLabel: data.fileSizeLabel,
    sha256: data.sha256,
    notes: data.notes,
  };
}

export interface LinkTestResult {
  ok: boolean;
  status?: number;
  contentLengthLabel?: string;
  message: string;
}

export async function testDownloadLink(url: string): Promise<LinkTestResult> {
  const safe = isSafeHttpUrl(url);
  if (!safe) {
    return { ok: false, message: 'Enter a valid https:// download URL first.' };
  }
  try {
    const res = await fetch(safe, { method: 'HEAD', mode: 'cors' });
    if (res.ok) {
      const cl = Number(res.headers.get('content-length') || 0);
      const label = cl > 0 ? `${(cl / (1024 * 1024)).toFixed(2)} MB` : undefined;
      return {
        ok: true,
        status: res.status,
        contentLengthLabel: label,
        message: label
          ? `Link verified (HTTP ${res.status} · ${label}).`
          : `Link is live and reachable (HTTP ${res.status}).`,
      };
    }
    return {
      ok: false,
      status: res.status,
      message: `Server returned HTTP ${res.status}. Make sure the GitHub Release is published and public.`,
    };
  } catch {
    return {
      ok: false,
      message:
        'Could not verify via browser CORS (normal for some GitHub redirect URLs). Tap "Download APK" to test directly in your browser.',
    };
  }
}
