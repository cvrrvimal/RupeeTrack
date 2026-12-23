# RupeeTrack — Android APK & Google Play Store Publishing Guide

- **Official App Name:** RupeeTrack
- **Application ID / Package Name:** `com.rupeetrack.app`
- **Version:** `2.0.0` (`versionCode: 4`)
- **Tagline (EN):** Every Rupee, Every Expense, Under Control.
- **Tagline (HI):** हर रुपये का हिसाब, हर खर्च पर नियंत्रण।
- **Brand Colors:** Emerald Green `#10B981` · White `#FFFFFF` · Deep Navy `#0F172A` · Soft Gold `#FBBF24`
- **Privacy Policy URL:** `https://ais-pre-kopsfd2yajrcvqipxgxn6e-1053439185347.asia-east1.run.app/privacy-policy.html` (or your own domain `/privacy-policy.html`)
- **Developer Contact:** `skboy8959@gmail.com`

---

## Why APK/AAB Binaries Aren't Pre-Built Inside This Cloud Sandbox

This container runs **Node.js + Linux** without **Java JDK 17**, **Gradle**, or the **Android SDK** (`java: not found`, `ANDROID_HOME` unset). Therefore, a genuine signed `.apk` or `.aab` cannot be compiled inside this sandbox.

However, the **real, complete native Capacitor Android project** (`android/`) is already generated and configured in this repository with:
- Launcher icons (`mipmap-mdpi` through `mipmap-xxxhdpi` + adaptive foreground & background XML)
- Branded Deep Navy splash screen (`drawable*/splash.png`)
- Release keystore signing configuration in `android/app/build.gradle`
- Android hardware back-button support
- GitHub Actions cloud build pipeline (`.github/workflows/build-android.yml`)

---

## Option 1 — Build Signed APK & AAB Automatically on GitHub (No Android Studio Required)

1. Push/sync this project to a GitHub repository.
2. Generate your private release keystore once on any computer with Java installed:
   ```bash
   keytool -genkeypair -v -keystore rupeetrack-release.jks \
     -keyalg RSA -keysize 2048 -validity 10000 -alias rupeetrack
   ```
   **Important:** Back up `rupeetrack-release.jks` and its passwords safely. Every future update must use this same keystore.
3. Base64-encode the keystore:
   - macOS/Linux: `base64 -w 0 rupeetrack-release.jks` (or `base64 rupeetrack-release.jks | tr -d '\n'`)
   - Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("rupeetrack-release.jks"))`
4. In GitHub repo → **Settings → Secrets and variables → Actions**, add:
   - `KEYSTORE_BASE64` — base64 text of `rupeetrack-release.jks`
   - `KEYSTORE_PASSWORD` — keystore password
   - `KEY_ALIAS` — `rupeetrack`
   - `KEY_PASSWORD` — key password
5. Push a version tag (e.g., `git tag v2.0.0 && git push --tags`) or click **Actions → Build & Sign RupeeTrack Android APK + AAB → Run workflow**.
6. Download the real compiled files directly from **Releases** (permanent HTTPS download links for both `RupeeTrack-release.apk` and `RupeeTrack-release.aab`) or **Workflow Artifacts**.

> Tip: Even before adding keystore secrets, running the workflow produces an installable `RupeeTrack-debug.apk` you can test on your own phone right away.

---

## Option 2 — Build Signed APK & AAB Locally in Android Studio

1. Clone the repository and run:
   ```bash
   npm install
   npm run build
   npx cap sync android
   npx cap open android
   ```
2. In Android Studio, wait for Gradle sync to finish.
3. Go to **Build → Generate Signed Bundle / APK...**
   - Select **APK** to build `app-release.apk` for direct phone installation / WhatsApp / Telegram sharing.
   - Select **Android App Bundle** to build `app-release.aab` for Google Play Store upload.
4. Choose or create your `rupeetrack-release.jks` keystore and finish.

---

## Google Play Store Publishing Checklist

1. **Google Play Console Account**
   - Register at [play.google.com/console](https://play.google.com/console) ($25 one-time fee).
2. **Create App**
   - App name: `RupeeTrack`
   - Default language: English (India / US) + optional Hindi translation
   - App or game: **App** · Free or paid: **Free**
3. **Store Listing Assets (Already Prepared)**
   - **App Icon (512×512 PNG):** `/public/pwa-512x512.png`
   - **High-Res Master Logo (1024×1024 PNG):** `/public/rupeetrack-logo-1024.png`
   - **Adaptive Foreground (1024×1024 transparent):** `/public/rupeetrack-adaptive-foreground-1024.png`
   - **Feature Graphic (1024×500 PNG):** Export from your splash/brand colors (`#0F172A` navy + `#10B981` emerald + logo + tagline)
   - **Phone Screenshots:** Capture 2–8 screenshots of Home Dashboard, Add Expense, Date-Wise Calendar, Reports, and Dark Mode.
4. **Suggested Store Copy**
   - **Short Description (≤80 chars):**
     `Track daily expenses offline, manage budgets, view charts & export PDF/CSV.`
   - **Category:** Finance
5. **Privacy Policy & Data Safety**
   - **Privacy Policy URL:** host `public/privacy-policy.html` on HTTPS and paste the link.
   - **Data Safety Form:**
     - Does your app collect or share any of the required user data types? **No** (all records are stored strictly on-device in IndexedDB).
   - **Content Rating:** Complete questionnaire (Finance utility, no ads/violence → rated Everyone / PEGI 3).
   - **App Access:** All functionality works without login credentials.
6. **Upload Release AAB**
   - Go to **Testing → Internal testing** (recommended first) or **Production → Create new release**.
   - Upload `RupeeTrack-release.aab` (with Google Play App Signing enabled).
   - Submit for review.
7. **Distribute Direct APK + Updates**
   - Upload `RupeeTrack-release.apk` to GitHub Releases or your own HTTPS server.
   - Paste that direct `.apk` URL inside **RupeeTrack → Install & Share App** so the official Download APK button and QR code point straight to your signed installer.
   - For future updates: bump `versionCode` (e.g. `4 → 5`) and `versionName` (e.g. `2.0.0 → 2.1.0`) in `android/app/build.gradle`, update `public/version.json`, rebuild signed APK/AAB using the **exact same keystore**, and publish. Android will smoothly update existing installations without losing any user expense data.
