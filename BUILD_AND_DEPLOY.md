# DupFinder — Build & Deployment Guide

> **Full production guide for Android device testing, APK build, EAS cloud build, and Play Store deployment.**

---

## Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [Project Setup](#2-project-setup)
3. [Android Device Testing (USB)](#3-android-device-testing-usb)
4. [Android Emulator Testing](#4-android-emulator-testing)
5. [Building a Debug APK Locally](#5-building-a-debug-apk-locally)
6. [Building a Release APK via EAS](#6-building-a-release-apk-via-eas)
7. [Building an AAB for Google Play](#7-building-an-aab-for-google-play)
8. [iOS Build (Mac Required)](#8-ios-build-mac-required)
9. [Environment Variables & Secrets](#9-environment-variables--secrets)
10. [Permissions Reference](#10-permissions-reference)
11. [Troubleshooting](#11-troubleshooting)
12. [App Architecture Summary](#12-app-architecture-summary)
13. [Known Limitations & Roadmap](#13-known-limitations--roadmap)

---

## 1. Prerequisites

### Required Software

| Tool | Version | Install |
|------|---------|---------|
| Node.js | ≥ 18.x LTS | https://nodejs.org |
| npm | ≥ 9.x (bundled with Node) | — |
| Git | Any | https://git-scm.com |
| Expo CLI | Latest | `npm install -g expo-cli` |
| EAS CLI | Latest | `npm install -g eas-cli` |
| Java JDK | 17 (LTS) | https://adoptium.net |
| Android Studio | Hedgehog+ | https://developer.android.com/studio |

### Android Studio Setup (Required for local builds)

1. Open Android Studio → **SDK Manager** → **SDK Platforms**
   - ✅ Android 14 (API 34)
   - ✅ Android 13 (API 33)
   - ✅ Android 7.0 (API 24) — minimum supported

2. **SDK Tools** tab:
   - ✅ Android SDK Build-Tools 34.0.0
   - ✅ Android Emulator
   - ✅ Android SDK Platform-Tools
   - ✅ Intel x86 Emulator Accelerator (HAXM) — or ARM for Apple Silicon

3. Set environment variables in `~/.bashrc` or `~/.zshrc`:
   ```bash
   export ANDROID_HOME=$HOME/Android/Sdk         # macOS/Linux
   # Windows: C:\Users\YourName\AppData\Local\Android\Sdk
   export PATH=$PATH:$ANDROID_HOME/emulator
   export PATH=$PATH:$ANDROID_HOME/platform-tools
   export PATH=$PATH:$ANDROID_HOME/tools
   ```

4. Verify:
   ```bash
   adb --version          # should print Android Debug Bridge version
   java --version         # should print 17.x
   ```

---

## 2. Project Setup

```bash
# 1. Extract the zip
unzip dupfinder.zip
cd dupfinder

# 2. Install all npm dependencies
npm install

# 3. Verify Expo installation
npx expo --version        # should print 51.x
```

### What gets installed

Key packages and their purpose:

| Package | Version | Purpose |
|---------|---------|---------|
| `expo` | ~51.0.28 | Core framework |
| `expo-media-library` | ~16.0.4 | Photo/video/audio access via Android MediaStore |
| `expo-sqlite` | ~14.0.6 | Local SQLite database (WAL mode) |
| `expo-crypto` | ~13.0.2 | SHA-256 / SHA-512 for file hashing |
| `expo-file-system` | ~17.0.1 | File I/O and size resolution |
| `expo-document-picker` | ~12.0.2 | Album/file picker UI |
| `expo-build-properties` | ~0.12.5 | Android SDK version config |
| `@shopify/flash-list` | 1.6.3 | 60fps virtualized list (handles 100k+ items) |
| `zustand` | ^4.5.4 | Lightweight state management |
| `@react-native-async-storage/async-storage` | 1.23.1 | Settings persistence |
| `react-native-gesture-handler` | ~2.16.1 | Swipe/gesture support |
| `react-native-reanimated` | ~3.10.1 | Smooth animations |

---

## 3. Android Device Testing (USB)

This is the **fastest** way to test on a real Android device.

### Step 1 — Enable Developer Options on your Android device

1. Go to **Settings → About Phone**
2. Tap **Build Number** 7 times rapidly
3. You should see: *"You are now a developer!"*

### Step 2 — Enable USB Debugging

1. Go to **Settings → Developer Options**
2. Enable **USB Debugging**
3. Enable **Install via USB** (if shown)
4. Optional: Enable **Stay awake** (prevents screen lock during testing)

### Step 3 — Connect and authorize

```bash
# Connect phone via USB cable (use data cable, not charge-only)

# Verify device is detected
adb devices

# Expected output:
# List of devices attached
# XXXXXXXX    device
```

When you connect, your phone will show: **"Allow USB debugging?"** — tap **Always allow from this computer**, then **OK**.

### Step 4 — Run the app

```bash
# Option A: Expo Go (fastest, no build required)
npx expo start
# Scan QR code with Expo Go app from Play Store

# Option B: Direct to device (full native build)
npx expo run:android

# Option C: Expo start targeting Android
npx expo start --android
```

### Step 5 — First launch — Granting Permissions

On first launch you will see the **Permission Gate** screen:

1. Tap **Grant Access**
2. Android will show the permission dialogs:
   - **Android 13+ (API 33+):** Three separate dialogs for Photos, Videos, Music
   - **Android 7–12:** One dialog for Storage access
3. Tap **Allow** on each
4. The app will automatically proceed to the Scan screen

> ⚠️ **If you tap "Deny":** Go to **Settings → Apps → DupFinder → Permissions** and manually enable Photos & Videos and Music & Audio.

---

## 4. Android Emulator Testing

### Create an AVD (Android Virtual Device)

1. Open **Android Studio → Device Manager → Create Device**
2. Select hardware: **Pixel 6** (recommended)
3. Select system image: **API 34 (Android 14, x86_64)**
4. Finish and start the emulator

### Add media to emulator (important — emulator starts empty)

```bash
# Push sample images
adb push ~/Pictures/sample.jpg /sdcard/DCIM/Camera/sample.jpg
adb push ~/Music/sample.mp3 /sdcard/Music/sample.mp3

# Force media scan so MediaStore picks up the files
adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE \
  -d file:///sdcard/DCIM/Camera/sample.jpg

# Or scan everything
adb shell am broadcast -a android.intent.action.MEDIA_MOUNTED \
  -d file:///sdcard --receiver-include-background
```

### Run on emulator

```bash
# Start emulator first (or from Android Studio)
npx expo start --android

# Or with prebuild (generates native Android project)
npx expo run:android
```

---

## 5. Building a Debug APK Locally

A debug APK can be installed directly on any Android device without signing.

### Prerequisites

- Android Studio installed
- `ANDROID_HOME` set correctly
- Java 17 installed

### Build steps

```bash
# Step 1: Generate the native Android project
npx expo prebuild --platform android --clean

# Step 2: Build the debug APK
cd android
./gradlew assembleDebug

# APK location:
# android/app/build/outputs/apk/debug/app-debug.apk

# Step 3: Install on connected device
adb install android/app/build/outputs/apk/debug/app-debug.apk

# Or copy to device manually and install via file manager
```

### One-liner (prebuild + install)

```bash
npx expo run:android --device
```

This builds and immediately installs on the connected device.

---

## 6. Building a Release APK via EAS

EAS (Expo Application Services) builds your APK in the cloud — **no Android Studio required**.

### Step 1 — Create an Expo account

```bash
# Register (free tier supports APK builds)
eas login
```

Or visit: https://expo.dev/signup

### Step 2 — Configure EAS project

```bash
# Run once to link this project to your Expo account
eas build:configure
```

This creates/updates `eas.json` (already included in this project).

### Step 3 — Build APK (preview profile)

```bash
# Build a release APK for internal testing / sideloading
eas build --platform android --profile preview

# This will:
# 1. Upload your code to EAS servers
# 2. Build an APK (signed with a managed keystore)
# 3. Give you a download link when done (~5-10 minutes)
```

### Step 4 — Install the APK

**Option A — Download link**
```
EAS provides a QR code and URL when build completes.
Scan the QR with your Android device to download and install.
```

**Option B — Via ADB**
```bash
# Download the APK, then:
adb install dupfinder-preview.apk
```

**Option C — EAS Update (OTA)**
```bash
# Push JS-only updates without rebuilding the APK
eas update --branch preview --message "Fix scan bug"
```

---

## 7. Building an AAB for Google Play

An Android App Bundle (AAB) is required for Play Store submission.

### Step 1 — Generate upload keystore

```bash
keytool -genkey -v \
  -keystore dupfinder-upload.keystore \
  -alias dupfinder-key \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

> ⚠️ **Store the keystore file and passwords safely.** Losing them means you cannot update your app on Play Store.

### Step 2 — EAS managed keystore (recommended)

EAS can manage the keystore automatically:

```bash
# Build production AAB
eas build --platform android --profile production
```

EAS will prompt you to generate a managed keystore on first build.

### Step 3 — Submit to Google Play

```bash
# After production build completes:
eas submit --platform android

# This uploads the AAB to Play Console (requires google-service-account.json)
```

### Setting up Google Service Account

1. Go to **Google Play Console → Setup → API access**
2. Link to a Google Cloud project
3. Create a Service Account with **Release Manager** permissions
4. Download the JSON key
5. Save as `google-service-account.json` in the project root
6. Update `eas.json`:
   ```json
   "submit": {
     "production": {
       "android": {
         "serviceAccountKeyPath": "./google-service-account.json",
         "track": "internal"
       }
     }
   }
   ```

---

## 8. iOS Build (Mac Required)

### Prerequisites (Mac only)

- macOS 13 (Ventura) or later
- Xcode 15+ (from App Store)
- Apple Developer account ($99/year for device builds)

### iOS Simulator (free)

```bash
npx expo start --ios
# Opens in iOS Simulator automatically
```

### iOS Device Build

```bash
# Register your Apple Developer account
eas login

# Build for iOS device
eas build --platform ios --profile preview

# Install via QR code from Expo dashboard
# Or: eas device:create to register test devices
```

### TestFlight (App Store Connect)

```bash
eas build --platform ios --profile production
eas submit --platform ios
```

---

## 9. Environment Variables & Secrets

Create a `.env` file in the project root for local development:

```bash
# .env (never commit this file)
EXPO_PUBLIC_APP_ENV=development
```

For EAS secrets:

```bash
# Set a secret in EAS (encrypted at rest)
eas secret:create --scope project --name MY_SECRET --value "my-value"

# List secrets
eas secret:list
```

---

## 10. Permissions Reference

### Android Permissions

| Permission | API Level | Purpose | Required |
|-----------|-----------|---------|----------|
| `READ_MEDIA_IMAGES` | API 33+ | Scan photos | ✅ Yes |
| `READ_MEDIA_VIDEO` | API 33+ | Scan videos | ✅ Yes |
| `READ_MEDIA_AUDIO` | API 33+ | Scan music | ✅ Yes |
| `READ_EXTERNAL_STORAGE` | API 24–32 | Scan all media (legacy) | ✅ Yes |
| `WRITE_EXTERNAL_STORAGE` | API 24–28 | Delete files (old Android) | ✅ Yes |
| `ACCESS_MEDIA_LOCATION` | API 29+ | GPS data in media files | ℹ️ Optional |

> **Android 13+ (API 33):** The app requests `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`, and `READ_MEDIA_AUDIO` separately via the new granular media permissions API. Users will see three separate permission dialogs.

> **Android 10–12 (API 29–32):** The app uses `READ_EXTERNAL_STORAGE` which covers all media types in one dialog.

> **Android 7–9 (API 24–28):** The app requests `READ_EXTERNAL_STORAGE` + `WRITE_EXTERNAL_STORAGE`.

### iOS Permissions

| Permission | Purpose |
|-----------|---------|
| `NSPhotoLibraryUsageDescription` | Access Photos library |
| `NSPhotoLibraryAddUsageDescription` | Save media to Photos |
| `NSMusicLibraryUsageDescription` | Access Music library |

### Runtime Permission Flow

The app uses a **PermissionGate** component that:
1. Checks current permission status on launch
2. Shows a friendly permission explanation screen if not granted
3. Calls `MediaLibrary.requestPermissionsAsync()` when user taps **Grant Access**
4. Deep-links to device Settings if permission was permanently denied

---

## 11. Troubleshooting

### ❌ `adb: command not found`

```bash
# Add platform-tools to PATH
export PATH=$PATH:$ANDROID_HOME/platform-tools
# Then reload shell: source ~/.zshrc or source ~/.bashrc
```

### ❌ Device not detected by `adb devices`

```bash
# Kill and restart ADB server
adb kill-server
adb start-server
adb devices

# On Windows: run as Administrator
# On Linux: add udev rules for your device vendor
```

### ❌ `JAVA_HOME is not set`

```bash
# macOS (with Homebrew)
export JAVA_HOME=$(/usr/libexec/java_home -v 17)
export PATH=$JAVA_HOME/bin:$PATH

# Linux
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
export PATH=$JAVA_HOME/bin:$PATH

# Windows: set via System Properties → Environment Variables
```

### ❌ `SDK location not found`

```bash
# Create local.properties in /android folder
echo "sdk.dir=$ANDROID_HOME" > android/local.properties
```

### ❌ Gradle build fails on Windows

```bash
# Use Git Bash or WSL2 instead of CMD
# Alternatively:
gradlew.bat assembleDebug   # Windows CMD
```

### ❌ `Permission denied` on first scan

The PermissionGate handles this, but if it persists:

```
Device Settings → Apps → DupFinder → Permissions
→ Enable: Photos and Videos, Music and Audio
```

### ❌ `FlashList`-related warning in console

```
FlashList's rendered size is not usable.
```

This is a non-fatal warning that appears briefly on initial render. It resolves itself after the list has measured. The app suppresses this in `App.tsx` via `LogBox.ignoreLogs`.

### ❌ Scan finds 0 duplicates on emulator

The Android emulator has an **empty media library** by default. Push test files:

```bash
# Create test duplicates
adb push ~/photo.jpg /sdcard/DCIM/Camera/photo1.jpg
adb push ~/photo.jpg /sdcard/DCIM/Camera/photo2.jpg
adb push ~/photo.jpg /sdcard/DCIM/Downloads/photo3.jpg

# Trigger media scan
adb shell am broadcast -a android.intent.action.MEDIA_MOUNTED \
  -d file:///sdcard --receiver-include-background

# Wait 5-10 seconds, then run scan
```

### ❌ `expo-sqlite` crash on first launch

If the app crashes immediately on first run, the SQLite database may have failed to initialize. Clear app data:

```
Device Settings → Apps → DupFinder → Storage → Clear Data
```

Then relaunch.

### ❌ `Reanimated` warning at startup

```
[Reanimated] Reduced motion setting is enabled on this device.
```

Non-fatal. Disable Reduced Motion in device Accessibility settings to remove it.

### ❌ Hash computing is slow

- Switch from **Blake3** to **CRC32** in Settings → Hash type (faster reads)
- Reduce scan scope: scan one album instead of all media
- Enable **Size** check method for instant grouping without file reads

### ❌ `npm install` fails with peer dependency errors

```bash
# Use legacy peer deps flag
npm install --legacy-peer-deps
```

### ❌ EAS build fails with "invalid credentials"

```bash
eas logout
eas login
eas build --platform android --profile preview
```

---

## 12. App Architecture Summary

```
dupfinder/
├── App.tsx                    # Entry: bootstrap → permission gate → navigator
├── app.json                   # Expo config: SDK versions, permissions, plugins
├── eas.json                   # EAS Build profiles (debug/preview/production)
├── package.json               # Dependencies and build scripts
│
└── src/
    ├── types/index.ts         # All shared TypeScript interfaces and enums
    │
    ├── store/                 # Zustand state (persisted to AsyncStorage)
    │   ├── useDirectoryStore  # Scan directories list
    │   ├── useScanStore       # Scan progress, results, file selection
    │   └── useSettingsStore   # App settings (hash type, methods, toggles)
    │
    ├── db/database.ts         # expo-sqlite layer — scan history, groups, actions
    │
    ├── services/
    │   ├── HashService.ts     # CRC32 (native), Blake3/XXH3 (SHA proxy)
    │   ├── FileScanner.ts     # Core scan engine — batched, async, cancel/pause
    │   ├── MusicScanner.ts    # Music metadata + exact/fuzzy duplicate detection
    │   └── FileActions.ts     # Delete (MediaLibrary), soft-trash, verify
    │
    ├── hooks/
    │   ├── usePermissions.ts  # Android 13+ granular permission handling
    │   └── useScanner.ts      # Orchestrates scan service + store updates
    │
    ├── navigation/Navigator   # Bottom tab navigator (Scan/Results/Cleanup/Settings)
    │
    ├── components/
    │   ├── PermissionGate     # First-launch permission flow UI
    │   ├── UI.tsx             # 11 reusable components (Button, Card, Badge, …)
    │   ├── ScanModeSidebar    # Left sidebar with 9 scan modes
    │   ├── DuplicateGroupItem # Expandable group card with thumbnail previews
    │   ├── MusicGroupItem     # Music duplicate group with metadata display
    │   └── ScanProgressOverlay # Live scan progress with pause/cancel controls
    │
    ├── screens/
    │   ├── ScanScreen         # Directory management + mode/hash config
    │   ├── ResultsScreen      # FlashList results + smart selection + search/filter
    │   ├── CleanupScreen      # Bulk delete, smart strategies, cleanup history
    │   └── SettingsScreen     # All configurable settings
    │
    └── utils/
        ├── theme.ts           # Dark theme colors, typography, spacing
        ├── formatters.ts      # formatBytes, formatDate, formatDuration, …
        └── fileUtils.ts       # File type helpers, sorting, grouping
```

### Data Flow

```
User taps Search
     │
     ▼
useScanner.startNewScan()
     │
     ▼
FileScanner.runScan()          ←── Reads MediaLibrary assets in pages of 300
     │
     ├── Phase 1: Fetch all assets
     ├── Phase 2: Convert to FileInfo (resolve sizes)
     ├── Phase 3: Apply size filters
     └── Phase 4: Hash/Size/Name grouping
               │
               ▼ (hash method)
         HashService.hashBatch()   ←── CRC32 / SHA-256 / SHA-512
               │
               ▼
         Build DuplicateGroups[]
               │
               ▼
     useScanStore.completeScan()  ←── Triggers re-render via Zustand
               │
               ▼
     database.saveScanResult()   ←── Persist to SQLite
               │
               ▼
     ResultsScreen re-renders via FlashList
```

### Performance Design

| Challenge | Solution |
|-----------|----------|
| 50k+ files | MediaLibrary pagination (300/page) |
| UI freeze during hashing | `await new Promise(r => setTimeout(r, 0))` every 5 files |
| Large result lists | `@shopify/flash-list` with `estimatedItemSize` |
| Android ANR | Batch size reduced to 50, yield every iteration |
| Memory pressure | Only hash same-size file groups (pre-filter by size) |

---

## 13. Known Limitations & Roadmap

### Current Limitations

| Limitation | Detail | Workaround |
|-----------|--------|------------|
| Hash algorithm accuracy | Blake3/XXH3 use SHA-256/512 proxy | Use CRC32 for speed, Blake3 for accuracy |
| iOS filesystem | iOS sandbox limits access to Photos only | Use MediaLibrary (already implemented) |
| Large file hashing | Full file read up to 128 KB | Files >128 KB use first 128 KB as fingerprint |
| Folder picker | No true SAF folder picker in Expo managed workflow | Uses MediaLibrary album picker |
| Music metadata | No full ID3 tag reading (expo-av limitation) | Title/artist derived from filename heuristics |
| Undo delete | Files deleted via MediaLibrary cannot be recovered | Use soft-trash mode (Settings → Use Trash) |

### Planned Enhancements

- [ ] **Native Blake3** — integrate `react-native-quick-crypto` for true Blake3 hashing
- [ ] **Full ID3 tag reading** — integrate `react-native-track-player` metadata API
- [ ] **Perceptual image hashing** — pHash for visually similar (not just identical) images
- [ ] **SAF folder picker** — integrate `react-native-document-picker` with SAF support
- [ ] **Undo delete** — recycle bin with 30-day retention
- [ ] **Background scanning** — use Expo Background Fetch for large libraries
- [ ] **Scan scheduling** — weekly automated scans
- [ ] **Cloud backup** — sync scan history to Firebase/Supabase
- [ ] **Widgets** — Android home screen widget showing savings

---

## Quick Command Reference

```bash
# Development
npm install                              # Install dependencies
npx expo start                           # Start dev server (Expo Go)
npx expo start --android                 # Start on Android device/emulator
npx expo start --ios                     # Start on iOS simulator (Mac only)

# Local native build
npx expo prebuild --platform android     # Generate /android folder
cd android && ./gradlew assembleDebug    # Build debug APK
adb install app/build/outputs/apk/debug/app-debug.apk  # Install

# EAS cloud build
eas build --platform android --profile preview     # Build APK (internal)
eas build --platform android --profile production  # Build AAB (Play Store)
eas build --platform ios --profile preview         # Build IPA (TestFlight)

# Deploy
eas submit --platform android            # Submit AAB to Play Store
eas submit --platform ios               # Submit IPA to App Store
eas update --branch production --message "Update"  # OTA JS update

# Diagnostics
adb devices                              # List connected devices
adb logcat | grep -i dupfinder          # View app logs
npx expo doctor                          # Check project health
```

---

*DupFinder v1.0.0 · Built with Expo 51 · React Native 0.74 · TypeScript*
*Inspired by Czkawka (Hiccup) by qarmin — https://github.com/qarmin/czkawka*
