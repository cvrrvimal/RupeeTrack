import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Link2,
  MessageCircle,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { AppSettings } from '../types/expense';
import {
  CURRENT_APP_VERSION,
  LinkTestResult,
  ReleaseManifest,
  fetchReleaseManifest,
  getGitHubReleaseUrls,
  isNewerVersion,
  isSafeHttpUrl,
  normalizeGithubRepo,
  testDownloadLink,
} from '../utils/releaseInfo';
import { BrandLogoMark, BrandWordmark } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

const DEFAULT_APP_ORIGIN =
  typeof window !== 'undefined' && window.location.origin.startsWith('http')
    ? window.location.origin
    : 'https://ais-pre-kopsfd2yajrcvqipxgxn6e-1053439185347.asia-east1.run.app';

interface InstallShareViewProps {
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  onNotify: (title: string, description?: string, kind?: 'success' | 'error' | 'warning' | 'info') => void;
}

export function InstallShareView({
  settings,
  onUpdateSettings,
  onNotify,
}: InstallShareViewProps) {
  const { isInstalled, isInstallable, isIOS } = usePWAInstall();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [repoDraft, setRepoDraft] = useState(settings.githubRepo || '');
  const [apkUrlDraft, setApkUrlDraft] = useState(settings.apkDownloadUrl || '');
  const [downloadPageDraft, setDownloadPageDraft] = useState(
    settings.customShareUrl || `${DEFAULT_APP_ORIGIN}/download.html`,
  );
  const [manifestUrlDraft, setManifestUrlDraft] = useState(settings.updateManifestUrl || '');

  const [qrMode, setQrMode] = useState<'page' | 'apk'>('page');
  const [copied, setCopied] = useState(false);
  const [qrReady, setQrReady] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [testingLink, setTestingLink] = useState(false);
  const [linkTest, setLinkTest] = useState<LinkTestResult | null>(null);
  const [remoteRelease, setRemoteRelease] = useState<ReleaseManifest | null>(null);
  const [manifestState, setManifestState] = useState<'idle' | 'loading' | 'found' | 'missing' | 'error'>('idle');

  const safeApkHref = isSafeHttpUrl(settings.apkDownloadUrl);
  const hasVerifiedApk = Boolean(
    (manifestState === 'found' && remoteRelease && isSafeHttpUrl(remoteRelease.apkUrl)) || linkTest?.ok,
  );
  const verifiedApkHref =
    remoteRelease && isSafeHttpUrl(remoteRelease.apkUrl) ? remoteRelease.apkUrl : safeApkHref;
  const normalizedRepo = normalizeGithubRepo(settings.githubRepo || '');
  const localDownloadPageHref = normalizedRepo
    ? `./download.html?repo=${encodeURIComponent(normalizedRepo)}`
    : './download.html';
  const safePageHref =
    isSafeHttpUrl(settings.customShareUrl) || `${DEFAULT_APP_ORIGIN}/download.html`;
  const activeQrUrl = qrMode === 'apk' && hasVerifiedApk ? verifiedApkHref : safePageHref;
  const updateAvailable = Boolean(
    remoteRelease && isNewerVersion(remoteRelease.version, CURRENT_APP_VERSION),
  );

  // Sync local drafts when settings update externally
  useEffect(() => {
    setRepoDraft(settings.githubRepo || '');
    setApkUrlDraft(settings.apkDownloadUrl || '');
    setDownloadPageDraft(settings.customShareUrl || `${DEFAULT_APP_ORIGIN}/download.html`);
    setManifestUrlDraft(settings.updateManifestUrl || '');
  }, [
    settings.githubRepo,
    settings.apkDownloadUrl,
    settings.customShareUrl,
    settings.updateManifestUrl,
  ]);

  // Check remote release manifest silently when configured
  useEffect(() => {
    if (!settings.updateManifestUrl) {
      setRemoteRelease(null);
      setManifestState('idle');
      return;
    }
    let cancelled = false;
    setManifestState('loading');
    fetchReleaseManifest(settings.updateManifestUrl)
      .then((manifest) => {
        if (cancelled) return;
        if (manifest) {
          setRemoteRelease(manifest);
          setManifestState('found');
        } else {
          setRemoteRelease(null);
          setManifestState('missing');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setRemoteRelease(null);
        setManifestState('error');
      });
    return () => {
      cancelled = true;
    };
  }, [settings.updateManifestUrl]);

  // Render crisp QR code onto canvas
  useEffect(() => {
    if (!canvasRef.current || !activeQrUrl) return;
    QRCode.toCanvas(
      canvasRef.current,
      activeQrUrl,
      {
        width: 240,
        margin: 2,
        color: {
          dark: '#0F172A',
          light: '#FFFFFF',
        },
        errorCorrectionLevel: 'M',
      },
      (err) => {
        setQrReady(!err);
      },
    );
  }, [activeQrUrl]);

  const shareMessage = safeApkHref
    ? `Download RupeeTrack for Android (Free & Offline Expense Tracker): ${safePageHref}`
    : `Track every rupee easily with RupeeTrack! Open the official download page: ${safePageHref}`;

  const handleConnectGithubRepo = async () => {
    const slug = normalizeGithubRepo(repoDraft);
    if (!slug) {
      onNotify(
        'Invalid Repository',
        'Enter your GitHub repository as username/repository (for example: rahul/rupeetrack).',
        'warning',
      );
      return;
    }
    const urls = getGitHubReleaseUrls(slug);
    if (!urls) return;
    setRepoDraft(slug);
    setApkUrlDraft(urls.apkUrl);
    setDownloadPageDraft(urls.pagesUrl);
    setManifestUrlDraft(urls.manifestUrl);
    await onUpdateSettings({
      githubRepo: slug,
      apkDownloadUrl: urls.apkUrl,
      customShareUrl: urls.pagesUrl,
      updateManifestUrl: urls.manifestUrl,
    });
    onNotify(
      'GitHub Releases Connected',
      `Configured free APK link, GitHub Pages site, and auto-update feed for ${slug}.`,
    );
  };

  const handleSaveManualLinks = async () => {
    const cleanApk = apkUrlDraft.trim();
    const cleanPage = downloadPageDraft.trim();
    const cleanManifest = manifestUrlDraft.trim();
    if (cleanApk && !isSafeHttpUrl(cleanApk)) {
      onNotify('Invalid APK URL', 'Start with https:// or http://', 'warning');
      return;
    }
    if (cleanPage && !isSafeHttpUrl(cleanPage)) {
      onNotify('Invalid Website URL', 'Start with https:// or http://', 'warning');
      return;
    }
    if (cleanManifest && !isSafeHttpUrl(cleanManifest)) {
      onNotify('Invalid Update URL', 'Start with https:// or http://', 'warning');
      return;
    }
    await onUpdateSettings({
      apkDownloadUrl: cleanApk || undefined,
      customShareUrl: cleanPage || undefined,
      updateManifestUrl: cleanManifest || undefined,
    });
    setLinkTest(null);
    onNotify('Distribution Links Saved', 'QR code and sharing links updated.');
  };

  const handleTestLink = async () => {
    const target = apkUrlDraft.trim() || safeApkHref;
    if (!target) {
      onNotify('No APK Link Yet', 'Connect your GitHub repository or paste an APK URL first.', 'warning');
      return;
    }
    setTestingLink(true);
    setLinkTest(null);
    try {
      const result = await testDownloadLink(target);
      setLinkTest(result);
      onNotify(
        result.ok ? 'APK Link Verified' : 'Link Check Result',
        result.message,
        result.ok ? 'success' : 'info',
      );
    } finally {
      setTestingLink(false);
    }
  };

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true);
    try {
      const targetManifest = settings.updateManifestUrl || manifestUrlDraft.trim();
      if (targetManifest) {
        const manifest = await fetchReleaseManifest(targetManifest);
        if (manifest) {
          setRemoteRelease(manifest);
          if (isNewerVersion(manifest.version, CURRENT_APP_VERSION)) {
            onNotify(
              `Update Available: v${manifest.version}`,
              manifest.fileSizeLabel
                ? `Size ${manifest.fileSizeLabel}. Tap Download APK to update safely.`
                : 'A newer RupeeTrack release is available.',
              'info',
            );
          } else {
            onNotify(
              'You Are Up To Date',
              `Installed v${CURRENT_APP_VERSION} matches latest release v${manifest.version}.`,
            );
          }
          return;
        }
      }
      // Fallback check against local version.json
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { version: string; buildNumber: number };
        onNotify(
          'Up To Date',
          targetManifest
            ? `No remote GitHub release published yet. Running v${data.version} (build ${data.buildNumber}).`
            : `Running RupeeTrack v${data.version} (build ${data.buildNumber}).`,
        );
      } else {
        onNotify('Update Check Skipped', 'Using cached offline version.', 'info');
      }
    } catch {
      onNotify('Offline Mode', 'Connect to the internet to check for newer releases.', 'info');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(activeQrUrl);
      setCopied(true);
      onNotify('Link Copied', qrMode === 'apk' ? 'Direct APK URL copied.' : 'Download website link copied.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('Copy Failed', 'Select and copy the URL manually.', 'warning');
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'RupeeTrack — Android App',
          text: shareMessage,
          url: activeQrUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await handleCopyLink();
  };

  const handleDownloadQrPng = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = qrMode === 'apk' ? 'RupeeTrack_APK_QR.png' : 'RupeeTrack_DownloadPage_QR.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    onNotify('QR Code Downloaded', 'Ready to print or share.');
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(activeQrUrl)}&text=${encodeURIComponent('RupeeTrack — Free Android Expense Tracker')}`;
  const displayVersion = remoteRelease?.version || CURRENT_APP_VERSION;
  const displaySize = remoteRelease?.fileSizeLabel || linkTest?.contentLengthLabel || 'Reported after GitHub build';

  return (
    <div className="animate-view-enter max-w-5xl space-y-6">
      {/* Update Available Notification */}
      {updateAvailable && remoteRelease && (
        <section className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                Update Available: RupeeTrack v{remoteRelease.version}
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-200 mt-0.5">
                {remoteRelease.notes || 'Bug fixes and improvements.'}{' '}
                {remoteRelease.fileSizeLabel ? `(${remoteRelease.fileSizeLabel})` : ''}
              </p>
            </div>
          </div>
          {isSafeHttpUrl(remoteRelease.apkUrl) && (
            <a
              href={remoteRelease.apkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              Download v{remoteRelease.version} APK
            </a>
          )}
        </section>
      )}

      {/* Official Download Hero Banner */}
      <section className="rounded-2xl bg-[#0F172A] text-white border border-slate-800 p-5 sm:p-7 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#10B981] via-[#10B981] to-[#FBBF24]" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <BrandLogoMark size={74} alt="RupeeTrack app icon" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-white">
                  Rupee<span className="text-emerald-400">Track</span>
                </span>
                <span className="text-xs font-mono text-emerald-300">
                  v{displayVersion} · {displaySize}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-medium text-emerald-300">
                Every Rupee, Every Expense, Under Control.
              </p>
              <p className="text-xs text-slate-300">
                Free Direct Android Distribution · Package: <code className="font-mono text-white">com.rupeetrack.app</code> · No Play Store Fee
              </p>
              <p className="text-[11px] font-medium pt-0.5">
                {manifestState === 'found' && remoteRelease ? (
                  <span className={remoteRelease.signed === false ? 'text-amber-300' : 'text-emerald-300'}>
                    {remoteRelease.signed === false
                      ? `Test Build (Debug-Signed) v${remoteRelease.version} verified on GitHub Releases.`
                      : `Signed Release APK v${remoteRelease.version} verified on GitHub Releases.`}
                  </span>
                ) : manifestState === 'missing' ? (
                  <span className="text-amber-300">
                    Repo connected ({normalizedRepo || 'custom'}), but no APK release is published yet. Push tag v{CURRENT_APP_VERSION} to build it.
                  </span>
                ) : manifestState === 'loading' ? (
                  <span className="text-slate-300">Checking GitHub Releases for APK...</span>
                ) : safeApkHref ? (
                  <span className="text-amber-300">
                    Link saved — publish your GitHub Release and tap Test Link to verify the APK download.
                  </span>
                ) : (
                  <span className="text-slate-300">
                    Not linked to GitHub Releases yet — connect your repository below to activate APK download.
                  </span>
                )}
              </p>

              <div className="pt-2.5 flex flex-wrap items-center gap-2.5">
                {hasVerifiedApk && verifiedApkHref ? (
                  <a
                    href={verifiedApkHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0F172A] text-sm font-bold transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    Download APK{remoteRelease?.version ? ` v${remoteRelease.version}` : ''}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : normalizedRepo ? (
                  <a
                    href={`https://github.com/${normalizedRepo}/releases`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-sm font-bold transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Open GitHub Releases
                  </a>
                ) : (
                  <a
                    href="#github-setup"
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0F172A] text-sm font-bold transition-colors"
                  >
                    <Link2 className="w-4 h-4" />
                    Connect GitHub Release
                  </a>
                )}

                <a
                  href={localDownloadPageHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs sm:text-sm font-medium transition-colors"
                >
                  <Globe className="w-4 h-4" />
                  Open Download Website
                </a>

                {!isInstalled && (isInstallable || isIOS) && (
                  <PWAInstallButton label="Install Now" />
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNativeShare}
            className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            Share App
          </button>
        </div>
      </section>

      {/* QR Code & Direct Sharing */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col items-center justify-between text-center gap-4">
          <div className="space-y-2 w-full">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Official QR Code
            </h3>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setQrMode('page')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  qrMode === 'page'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Download Page
              </button>
              <button
                type="button"
                disabled={!hasVerifiedApk}
                onClick={() => setQrMode('apk')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors disabled:opacity-40 ${
                  qrMode === 'apk'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Direct APK
              </button>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <canvas ref={canvasRef} className="block w-[220px] h-[220px]" />
          </div>

          <button
            type="button"
            disabled={!qrReady}
            onClick={handleDownloadQrPng}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download QR Code (PNG)
          </button>
        </section>

        <section
          id="github-setup"
          className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Free GitHub Releases &amp; Pages Setup (₹0 Hosting)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                Enter your public GitHub repository once to auto-generate permanent APK download, GitHub Pages website, and automatic update links. No GitHub account is needed for users downloading your APK.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={repoDraft}
                onChange={(e) => setRepoDraft(e.target.value)}
                placeholder="username/rupeetrack"
                aria-label="GitHub repository slug"
                className="flex-1 min-w-0 px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleConnectGithubRepo}
                className="px-4 py-2.5 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#0F172A] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Connect Repo
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label htmlFor="apk-url-input" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Public Direct APK Link
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="apk-url-input"
                    type="url"
                    value={apkUrlDraft}
                    onChange={(e) => setApkUrlDraft(e.target.value)}
                    placeholder="https://github.com/user/rupeetrack/releases/latest/download/RupeeTrack-release.apk"
                    className="flex-1 min-w-0 px-3 py-2 min-h-[38px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    disabled={testingLink}
                    onClick={handleTestLink}
                    className="px-3.5 py-2 min-h-[38px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {testingLink ? 'Testing...' : 'Test Link'}
                  </button>
                </div>
                {linkTest && (
                  <p className={`text-[11px] mt-1 ${linkTest.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                    {linkTest.message}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="page-url-input" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  GitHub Pages Download Website URL
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="page-url-input"
                    type="url"
                    value={downloadPageDraft}
                    onChange={(e) => setDownloadPageDraft(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2 min-h-[38px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={handleSaveManualLinks}
                    className="px-3.5 py-2 min-h-[38px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Save Links
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </a>
              <a
                href={telegramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium transition-colors"
              >
                <Send className="w-4 h-4" />
                Telegram
              </a>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-xs font-medium transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied' : 'Copy Link'}
              </button>
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-xl bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                More
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <a
              href="./privacy-policy.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium hover:underline"
            >
              <ShieldCheck className="w-4 h-4" />
              Privacy Policy
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              disabled={checkingUpdate}
              onClick={handleCheckUpdates}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
              Check for Updates
            </button>
          </div>
        </section>
      </div>

      {/* Zero-Cost Release Workflow & Instructions */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Installation &amp; Free Update Instructions
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
            Built with 100% free tools — no Google Play fee, no paid server, no paid database. Android always verifies signatures before installing updates, preserving existing expense data safely.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              For Users (Installing the APK)
            </p>
            <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
              <li>Open the official download website or scan the QR code above.</li>
              <li>Tap <strong>Download APK</strong> to save <code>RupeeTrack-release.apk</code> (no login needed).</li>
              <li>Open the downloaded file and allow <strong>Install unknown apps</strong> once if Android asks.</li>
              <li>Tap <strong>Install</strong> — RupeeTrack appears on your home screen &amp; works offline.</li>
            </ol>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              For You (Free Build &amp; Future Updates)
            </p>
            <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
              <li>Push this project to a public GitHub repo (enable <strong>Settings → Pages → GitHub Actions</strong>).</li>
              <li>Save your private <code>rupeetrack-release.jks</code> keystore secrets once in GitHub Settings.</li>
              <li>Push tag <code>v2.0.0</code> — GitHub compiles &amp; publishes <code>RupeeTrack-release.apk</code> + <code>latest.json</code> automatically.</li>
              <li>For future updates, bump <code>versionCode</code>, push <code>v2.1.0</code>, and users see an in-app <strong>Update Available</strong> alert without losing data.</li>
            </ol>
          </div>
        </div>
      </section>

      {/* Brand Identity & Downloadable Assets */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BrandLogoMark size={40} />
          <div>
            <BrandWordmark name="RupeeTrack" size="sm" />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Free static assets ready for GitHub Pages &amp; future releases
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <a
            href={localDownloadPageHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-medium"
          >
            <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Download Page
          </a>
          <a
            href="./privacy-policy.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-medium"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Privacy Policy
          </a>
          <a
            href="./rupeetrack-logo-1024.png"
            download="rupeetrack-logo-1024.png"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-medium"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Logo (1024px)
          </a>
          <a
            href="./splash-screen.png"
            download="rupeetrack-splash-screen.png"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-medium"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Splash PNG
          </a>
        </div>
      </section>
    </div>
  );
}
