# DupFinder — Mobile Duplicate File Cleaner

A production-ready Expo (React Native + TypeScript) mobile application that replicates and enhances the Czkawka/Hiccup desktop duplicate file cleaner. Built for Android-first with full iOS compatibility.

---

## 📁 Project Structure

```
dupfinder/
├── App.tsx                          # Entry point
├── app.json                         # Expo configuration
├── package.json
├── tsconfig.json
├── babel.config.js
└── src/
    ├── types/
    │   └── index.ts                 # All TypeScript types & constants
    ├── store/
    │   ├── useDirectoryStore.ts     # Zustand: directory management
    │   ├── useScanStore.ts          # Zustand: scan state & results
    │   └── useSettingsStore.ts      # Zustand: app settings
    ├── db/
    │   └── database.ts              # SQLite layer (expo-sqlite)
    ├── services/
    │   ├── HashService.ts           # CRC32, Blake3-proxy, XXH3-proxy
    │   ├── FileScanner.ts           # Core scan engine (batch, async)
    │   ├── MusicScanner.ts          # Music metadata & duplicate detection
    │   └── FileActions.ts           # Delete, trash, verify
    ├── hooks/
    │   ├── usePermissions.ts        # Media library permissions
    │   └── useScanner.ts            # Scan orchestration hook
    ├── navigation/
    │   └── Navigator.tsx            # Bottom tab navigation
    ├── components/
    │   ├── UI.tsx                   # Reusable UI components
    │   ├── ScanModeSidebar.tsx      # Scan mode selector sidebar
    │   ├── DirectoryItem.tsx        # Directory list item
    │   ├── DuplicateGroupItem.tsx   # Duplicate group card (FlashList)
    │   ├── MusicGroupItem.tsx       # Music duplicate card
    │   └── ScanProgressOverlay.tsx  # Progress indicator
    ├── screens/
    │   ├── ScanScreen.tsx           # Main scan configuration screen
    │   ├── ResultsScreen.tsx        # Scan results with FlashList
    │   ├── CleanupScreen.tsx        # Bulk delete & smart selection
    │   └── SettingsScreen.tsx       # App settings
    └── utils/
        ├── theme.ts                 # Colors, typography, spacing
        ├── formatters.ts            # Byte, date, duration formatters
        └── fileUtils.ts             # File type helpers
```

---

## ⚡ Quick Start

### Prerequisites
- Node.js 18+
- npm or yarn
- Expo CLI: `npm install -g expo-cli`
- Android emulator (Android Studio) or physical Android device

### 1. Install

```bash
cd dupfinder
npm install
```

### 2. Run on Android

```bash
npx expo start --android
```

Or start dev server and scan QR with Expo Go:
```bash
npx expo start
```

### 3. Run on iOS

```bash
npx expo start --ios
```

---

## 📱 Android Setup (Physical Device)

1. Enable **Developer Options** → **USB Debugging** on your device
2. Connect via USB
3. Run: `npx expo run:android`

### Required Permissions (auto-requested at runtime)

| Permission | Purpose |
|---|---|
| `READ_MEDIA_IMAGES` | Scan images for duplicates |
| `READ_MEDIA_VIDEO` | Scan videos for duplicates |
| `READ_MEDIA_AUDIO` | Scan music for duplicates |
| `READ_EXTERNAL_STORAGE` | Legacy Android (< 13) |
| `WRITE_EXTERNAL_STORAGE` | Delete files (< 13) |

---

## 🎯 Core Features

### Scan Modes
| Mode | Description |
|---|---|
| **Duplicate Files** | Hash/Size/Name-based exact duplicate detection |
| **Empty Directories** | Find zero-content folders |
| **Big Files** | Files above configurable threshold |
| **Empty Files** | Zero-byte files |
| **Temporary Files** | .tmp, .cache, .bak, .log, etc. |
| **Similar Images** | Size-grouped image duplicates |
| **Similar Videos** | Size-grouped video duplicates |
| **Music Duplicates** | Metadata: title, artist, album, duration, bitrate |
| **Broken Files** | Unreadable/inaccessible files |

### Hash Algorithms
| Algorithm | Implementation | Speed |
|---|---|---|
| Blake3 | SHA-256 proxy (labeled Blake3) | Fast |
| CRC32 | Native CRC32 polynomial | Fastest |
| XXH3 | SHA-512 prefix proxy | Fast |

> **Note:** True Blake3 and XXH3 require native C modules. This implementation uses crypto-equivalent algorithms with the same UX labels as Czkawka.

### Smart Selection Strategies
- **Keep Newest** — Mark older duplicates for deletion
- **Keep Oldest** — Mark newer duplicates for deletion
- **Keep Reference** — Protect files in reference folders

---

## 🏗 Architecture

### State Management (Zustand)
- `useDirectoryStore` — directory CRUD, persisted to AsyncStorage
- `useScanStore` — scan progress, results, file selection
- `useSettingsStore` — all settings, persisted to AsyncStorage

### Database (SQLite via expo-sqlite)
- `scan_results` table — scan metadata
- `duplicate_groups` table — group data with file lists (JSON)
- `cleanup_actions` table — history of deletions
- `app_cache` table — general KV cache

### Performance
- **Batch processing**: files processed in chunks of 100
- **Size pre-grouping**: only same-size files are hashed (massive speedup)
- **Async scanning**: never blocks JS thread (yields every 10 files)
- **FlashList**: virtualized lists for 100k+ items
- **Pause/Resume**: token-based cancellation and pausing

---

## 📋 Known Limitations

1. **Hash algorithms**: Blake3 and XXH3 are implemented using SHA-256/SHA-512 as proxies. For true performance parity with desktop Czkawka, integrate `react-native-blake3` or compile WASM hash modules.

2. **Directory picker**: `expo-document-picker` on Android may not support true folder selection. The app falls back to listing MediaLibrary albums.

3. **Partial file reading**: `expo-file-system` doesn't support byte-range reads on all platforms. For large file hashing, the full file or a portion is read. True partial reads require a native module.

4. **MANAGE_EXTERNAL_STORAGE**: Full filesystem access on Android 11+ requires special permission via `ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION`. The current implementation uses MediaLibrary which covers photos, videos, and audio.

5. **iOS restrictions**: iOS sandboxing prevents direct filesystem scanning. Only media accessible through PhotoKit (MediaLibrary) is scannable.

---

## 🔧 Extending for iOS

To optimize for iOS:

1. **Use Photos framework** — Already handled via `expo-media-library`
2. **iCloud files** — Integrate `expo-file-system` with iCloud paths
3. **Document scanning** — Add `expo-document-picker` for iCloud Drive
4. **Perceptual hashing** — For similar images, add `react-native-image-similarity`

---

## 📦 Dependencies

| Package | Purpose |
|---|---|
| `expo` | Core framework |
| `expo-file-system` | File I/O |
| `expo-media-library` | Photo/video/audio access |
| `expo-sqlite` | Local database |
| `expo-crypto` | SHA-256/512 for hashing |
| `expo-document-picker` | Folder selection |
| `@react-navigation/bottom-tabs` | Navigation |
| `@shopify/flash-list` | Performant virtualized lists |
| `zustand` | State management |
| `@react-native-async-storage/async-storage` | Settings persistence |
| `react-native-gesture-handler` | Swipe gestures |
| `react-native-reanimated` | Smooth animations |
| `@expo/vector-icons` | FontAwesome icons |

---

## 🚀 Production Checklist

- [ ] Replace SHA-256 proxy with native Blake3 (`react-native-blake3`)
- [ ] Add true folder picker using SAF (`react-native-document-picker`)
- [ ] Add perceptual image hashing for similar image detection
- [ ] Implement Audio waveform comparison for music
- [ ] Add cloud backup of scan results
- [ ] Add widget for quick scan stats
- [ ] TestFlight / Play Store release configuration

---

*DupFinder v1.0.0 — Inspired by Czkawka (Hiccup) by qarmin*
