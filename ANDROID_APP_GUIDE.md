# Android App & Google Play Store Publishing Guide

This guide walks through turning **VedaKosa** into an installable Android `.apk` (for local installation and testing) and an `.aab` (Android App Bundle, required for publishing on the Google Play Store).

---

## 🌟 Why VedaKosa Is Already Play-Store Ready

VedaKosa is built as an offline-capable Progressive Web App (PWA):
- ✅ **Web App Manifest**: Configured in `astro.config.mjs` (`display: standalone`, theme colors, app name).
- ✅ **Service Worker**: `@vite-pwa/astro` caches pages, fonts, and assets for offline use.
- ✅ **App Icons**: High-res icons (`icon-192.png` and `icon-512.png`) are already in `public/`.
- ✅ **Policy Pages**: Live [`/privacy`](https://vedakosa.com/privacy) and [`/terms`](https://vedakosa.com/terms) pages required by Google Play Console.

There are two ways to package this project:
1. **Method 1 (Recommended): Google Trusted Web Activity (TWA) via Bubblewrap** — Lightweight (~2–3 MB), Google's official PWA-to-Play-Store standard. Updates automatically whenever the web site deploys.
2. **Method 2: Standalone Embedded App via Capacitor** — Embeds all HTML/JS files locally inside the APK. Works completely offline with zero dependency on the live domain.

---

## 🚀 Method 1: Google Trusted Web Activity (Recommended for Play Store)

Google's **Bubblewrap CLI** packages your PWA directly into an Android Studio project, generates the signing key, and builds both the debug/release `.apk` and the Play Store `.aab`.

### 1. Prerequisites

Before starting, ensure you have:
1. **Node.js** (>= 22.12.0)
2. **Java Development Kit (JDK 17 or 21)**:
   - Download from [Adoptium Temurin](https://adoptium.net/) or Oracle JDK.
   - Set your `JAVA_HOME` environment variable (e.g., `C:\Program Files\Eclipse Adoptium\jdk-17...`).
3. **Android SDK Command-line Tools**:
   - Bubblewrap will offer to download and install this automatically during the first run.

### 2. Install Bubblewrap CLI

Open PowerShell and install Bubblewrap globally:

```powershell
npm install -g @bubblewrap/cli
```

Verify installation:
```powershell
bubblewrap --version
```

### 3. Initialize the Android Project

Run `bubblewrap init` pointing to the live manifest:

```powershell
bubblewrap init --manifest=https://vedakosa.com/manifest.webmanifest
```

Bubblewrap will fetch your manifest and prompt you with configuration questions:
- **Domain:** `vedakosa.com`
- **Application name:** `VedaKosa`
- **Short name:** `VedaKosa`
- **Package ID (Application ID):** `com.vedakosa.app` *(must be unique on Play Store)*
- **Display mode:** `standalone`
- **Orientation:** `default`
- **Status bar & Navigation bar colors:** `#fcfbf7` (matches light parchment)
- **Signing Key:** Select **"Create a new key store"**. Enter a secure password, your name, and organization.
  > ⚠️ **CRITICAL:** Back up `android.keystore` and note your keystore password in a password manager. If you lose this file, you can never push updates to your Play Store listing!

### 4. Build the Installable `.apk` and Play Store `.aab`

Run:
```powershell
bubblewrap build
```

When the build finishes, you will find:
- **`app-release-signed.apk`**: **Installable `.apk`**. Copy this to any Android phone via USB, email, or Google Drive, tap it, and install directly.
- **`app-release-bundle.aab`**: **Android App Bundle**. This is the exact binary uploaded to the Google Play Console.

### 5. Remove Browser Address Bar (Digital Asset Links)

To make Android hide the Chrome URL bar and run full-screen like a 100% native app:

1. Bubblewrap prints your SHA-256 fingerprint and creates an `assetlinks.json` file.
2. Copy this file into your project at:
   ```
   public/.well-known/assetlinks.json
   ```
   It should look like this:
   ```json
   [
     {
       "relation": ["delegate_permission/common.handle_all_urls"],
       "target": {
         "namespace": "android_app",
         "package_name": "com.vedakosa.app",
         "sha256_cert_fingerprints": [
           "XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX:XX"
         ]
       }
     }
   ]
   ```
3. Deploy your website to Cloudflare:
   ```powershell
   npm run deploy:pages
   ```
4. Verify by opening `https://vedakosa.com/.well-known/assetlinks.json` in your browser. Once live, the app will run without a browser bar.

---

## 📦 Method 2: Standalone Embedded App (Capacitor)

Use this method if you want all pre-rendered HTML/JS/CSS bundled directly inside the APK so it works 100% offline on any phone without requiring domain verification.

### 1. Install Capacitor in the Project

```powershell
npm install @capacitor/core @capacitor/cli @capacitor/android --save-dev
```

### 2. Initialize Capacitor

```powershell
npx cap init VedaKosa com.vedakosa.app --web-dir=dist
```

### 3. Build Astro and Sync Assets

```powershell
npm run build
npx cap add android
npx cap copy android
```

### 4. Open in Android Studio & Generate APK

```powershell
npx cap open android
```

Inside Android Studio:
1. Wait for Gradle sync to complete.
2. To build an APK for your phone:
   - Click **Build &rarr; Build Bundle(s) / APK(s) &rarr; Build APK(s)**.
   - Locate the `.apk` under `android/app/build/outputs/apk/debug/app-debug.apk`.
3. To generate a signed Play Store release bundle:
   - Click **Build &rarr; Generate Signed Bundle / APK**.
   - Select **Android App Bundle** (`.aab`).
   - Create or select your keystore and build.

---

## 📋 Google Play Console Submission Checklist

When you are ready to publish on [Google Play Console](https://play.google.com/console/):

1. **Google Play Developer Account**: One-time $25 registration fee.
2. **App Details**:
   - **App Name**: `VedaKosa – Vedic Scriptures Reader`
   - **Short Description**: `Read Bhagavad Gita with Sanskrit shlokas, English & Hindi translations, and purports.`
   - **Full Description**: Describe the reading experience, word-by-word synonyms, offline capabilities, and commentaries.
3. **Store Assets Required by Google Play**:
   - **App Icon**: 512 × 512 px PNG (use `public/icon-512.png`).
   - **Feature Graphic**: 1024 × 500 px PNG or JPEG.
   - **Screenshots**: At least 2 phone screenshots (take screenshots of Chapter 1 and Reader view on your phone or emulator).
4. **App Content Declarations**:
   - **Privacy Policy**: Enter `https://vedakosa.com/privacy`
   - **Target Audience**: Everyone (All ages).
   - **Data Safety**:
     - *Does your app collect or share user data?* &rarr; **No** (all bookmarks, themes, and reading options are saved strictly in device localStorage).
     - *Does your app have ads?* &rarr; **No**.
     - *Financial / Account requirements:* &rarr; None (no login required).
5. **Release Track**:
   - Go to **Production &rarr; Create new release**.
   - Upload `app-release-bundle.aab`.
   - Submit for review (Google typically reviews new apps in 1 to 3 days).
