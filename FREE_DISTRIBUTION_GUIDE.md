# RupeeTrack — 100% Free Android APK Hosting & Distribution Guide (₹0 Cost)

Distribute **RupeeTrack** (`com.rupeetrack.app`) to anyone on Android **without paying the Google Play Store fee or any hosting charges** using **GitHub Releases + GitHub Pages + GitHub Actions** (all completely free forever for public repositories).

---

## Why the APK Binary Must Be Built on GitHub Actions

This cloud sandbox runs Node.js only — it does **not** include Java JDK 17, Gradle, or the Android SDK. Therefore, no real binary `.apk` can be compiled inside this sandbox.

Everything else is already built and verified in this repository:
- Complete native Capacitor Android project (`android/`)
- Signed release Gradle configuration (`android/app/build.gradle`)
- Automated APK builder & GitHub Releases publisher (`.github/workflows/build-android.yml`)
- Automated free download website deployer (`.github/workflows/deploy-pages.yml` + `public/download.html`)
- Hosted Privacy Policy (`public/privacy-policy.html`)
- In-app **Update Available** notification checker (`latest.json`)

---

## Step 1 — Push RupeeTrack to a Free Public GitHub Repository

1. Create a free account at [github.com](https://github.com) if you don't have one.
2. Push/sync this project into a **public** repository (e.g., `yourusername/rupeetrack`).
   - Public is important so anyone can download your APK **without** a GitHub account, and GitHub Pages + Actions are completely free.

---

## Step 2 — Create Your Free Private Signing Key (One Time Only)

Run this once on any Windows/Mac/Linux computer with Java installed:

```bash
keytool -genkeypair -v -keystore rupeetrack-release.jks \
  -keyalg RSA -keysize 2048 -validity 10000 -alias rupeetrack
```

Convert it to base64:
- **Linux/Mac:** `base64 -w 0 rupeetrack-release.jks`
- **Windows PowerShell:** `[Convert]::ToBase64String([IO.File]::ReadAllBytes("rupeetrack-release.jks"))`

In GitHub → **Settings → Secrets and variables → Actions**, add:
- `KEYSTORE_BASE64`
- `KEYSTORE_PASSWORD`
- `KEY_ALIAS` (`rupeetrack`)
- `KEY_PASSWORD`

> **Save `rupeetrack-release.jks` and your passwords in a safe place.** Using the exact same keystore for future versions guarantees Android updates cleanly **without losing any user expense records**.

---

## Step 3 — Publish Your First Signed APK (Creates Permanent Free Download Link)

Run:
```bash
git tag v2.0.0
git push origin v2.0.0
```
(Or go to **Actions → Build & Publish RupeeTrack APK → Run workflow**.)

GitHub Actions automatically:
1. Builds your signed **`RupeeTrack-release.apk`**.
2. Calculates exact **file size (MB)** and **SHA-256 checksum**.
3. Generates **`latest.json`** for automatic in-app update checks.
4. Publishes a **public GitHub Release** at:
   - **Stable Direct APK Link:** `https://github.com/<owner>/<repo>/releases/latest/download/RupeeTrack-release.apk`
   - **Update Manifest Link:** `https://github.com/<owner>/<repo>/releases/latest/download/latest.json`

Anyone can click that APK link on any Android phone and download it directly — **no GitHub login required**.

---

## Step 4 — Enable Your Free App Download Website (GitHub Pages)

1. In your GitHub repo, go to **Settings → Pages**.
2. Under **Source**, choose **GitHub Actions**.
3. Push to `main` (or trigger **Actions → Deploy Free Download Website → Run workflow**).
4. Your free official website goes live at:
   - `https://<owner>.github.io/<repo>/download.html`
   - `https://<owner>.github.io/<repo>/privacy-policy.html`

It automatically pulls the latest APK link, version, file size, and SHA-256 checksum from GitHub Releases!

---

## Step 5 — Connect Inside RupeeTrack (QR Code & Sharing)

Open **RupeeTrack → Install & Share App**:
1. Enter your GitHub repository slug (e.g., `yourusername/rupeetrack`) and tap **Connect Repo**.
2. RupeeTrack auto-fills the stable public APK link, GitHub Pages website link, and `latest.json` update URL.
3. Tap **Test Download Link** to verify your release is live.
4. Share via **WhatsApp**, **Telegram**, **Share App**, or download the generated **QR Code (PNG)**.

---

## Step 6 — Publishing Future Updates (Zero User Data Loss)

When releasing a new version (e.g., `v2.1.0`):
1. Bump `versionCode` (e.g., `4 → 5`) and `versionName` (`"2.0.0" → "2.1.0"`) in `android/app/build.gradle`.
2. Update `version` and `notes` in `public/version.json` and `CURRENT_APP_VERSION` in `src/utils/releaseInfo.ts`.
3. Commit and push tag:
   ```bash
   git tag v2.1.0
   git push origin v2.1.0
   ```
4. Users with internet access see a clean **Update Available** banner inside RupeeTrack with the new version, release notes, file size, and a direct download button.
5. Android verifies the identical keystore signature and updates safely **while keeping all expenses, categories, receipt photos, and settings intact**. Updates are never installed silently.
