// src/services/FileScanner.ts
import * as MediaLibrary from 'expo-media-library';
import * as FileSystem from 'expo-file-system';
import { FileInfo, ScanMode, ScanResult, DuplicateGroup, AppSettings, ScanDirectory } from '../types';
import { hashBatch } from './HashService';

const BATCH_SIZE = 50;  // Reduced from 100 for Android stability
const generateId = () => `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

// ─── Media type mapping ───────────────────────────────────────────────────────
function mediaAssetType(asset: MediaLibrary.Asset): FileInfo['mediaType'] {
  switch (asset.mediaType) {
    case 'photo': return 'photo';
    case 'video': return 'video';
    case 'audio': return 'audio';
    default: return 'unknown';
  }
}

// ─── Fetch all media assets with pagination ───────────────────────────────────
async function fetchAllAssets(
  mediaTypes: MediaLibrary.MediaTypeValue[],
  onProgress: (count: number) => void,
  cancelToken: { cancelled: boolean }
): Promise<MediaLibrary.Asset[]> {
  const assets: MediaLibrary.Asset[] = [];
  let after: string | undefined;
  let hasMore = true;

  while (hasMore && !cancelToken.cancelled) {
    try {
      const page = await MediaLibrary.getAssetsAsync({
        mediaType: mediaTypes,
        first: 300,  // Reduced page size for Android memory
        after,
        sortBy: [MediaLibrary.SortBy.modificationTime],
      });

      assets.push(...page.assets);
      after = page.endCursor;
      hasMore = page.hasNextPage;
      onProgress(assets.length);

      // Yield to prevent ANR
      await new Promise(r => setTimeout(r, 10));
    } catch (e) {
      console.warn('fetchAllAssets page error:', e);
      hasMore = false;
    }
  }

  return assets;
}

// ─── Convert asset to FileInfo ────────────────────────────────────────────────
// Uses getAssetInfoAsync for accurate localUri on Android
async function assetToFileInfo(asset: MediaLibrary.Asset): Promise<FileInfo> {
  let uri = asset.uri;
  let size = asset.fileSize ?? 0;

  // On Android, asset.uri is often a content:// URI which can be read directly
  // asset.fileSize can be 0 — try FileSystem to get real size
  if (size === 0) {
    try {
      const info = await FileSystem.getInfoAsync(uri, { size: true });
      if (info.exists && (info as any).size) {
        size = (info as any).size;
      }
    } catch {
      // Keep size as 0
    }
  }

  return {
    id: asset.id,
    uri,
    filename: asset.filename,
    size,
    modificationTime: asset.modificationTime,
    mediaType: mediaAssetType(asset),
    albumId: asset.albumId,
    albumName: asset.albumId,
  };
}

// ─── Group files by size ──────────────────────────────────────────────────────
function groupBySize(files: FileInfo[]): Map<number, FileInfo[]> {
  const map = new Map<number, FileInfo[]>();
  for (const f of files) {
    if (f.size <= 0) continue;
    const arr = map.get(f.size) ?? [];
    arr.push(f);
    map.set(f.size, arr);
  }
  return map;
}

// ─── Group files by name ──────────────────────────────────────────────────────
function groupByName(files: FileInfo[]): Map<string, FileInfo[]> {
  const map = new Map<string, FileInfo[]>();
  for (const f of files) {
    const key = f.filename.toLowerCase().trim();
    const arr = map.get(key) ?? [];
    arr.push(f);
    map.set(key, arr);
  }
  return map;
}

// ─── Build DuplicateGroup array from a grouping map ──────────────────────────
function buildDuplicateGroups(
  map: Map<string, FileInfo[]>,
  groupType: 'hash' | 'size' | 'name'
): DuplicateGroup[] {
  const groups: DuplicateGroup[] = [];
  for (const [key, files] of map.entries()) {
    if (files.length < 2) continue;
    const size = files[0].size;
    groups.push({
      id: generateId(),
      hash: groupType === 'hash' ? key : undefined,
      size,
      files,
      groupKey: key,
      wastedSpace: size * (files.length - 1),
      groupType,
      selected: [],
    });
  }
  return groups.sort((a, b) => b.wastedSpace - a.wastedSpace);
}

// ─── Scan options type ────────────────────────────────────────────────────────
export interface ScanOptions {
  mode: ScanMode;
  settings: AppSettings;
  directories: ScanDirectory[];
  onProgress: (update: {
    phase?: string;
    processedFiles?: number;
    totalFiles?: number;
    hashedFiles?: number;
    currentPath?: string;
    duplicatesFound?: number;
    groupsFound?: number;
    spaceSaveable?: number;
  }) => void;
  cancelToken: { cancelled: boolean };
  pauseToken: { paused: boolean };
}

// ─── Main scan entry point ────────────────────────────────────────────────────
export async function runScan(options: ScanOptions): Promise<ScanResult> {
  const { mode, settings, onProgress, cancelToken, pauseToken } = options;
  const startTime = Date.now();

  onProgress({ phase: 'scanning', processedFiles: 0, totalFiles: 0, currentPath: 'Loading media…' });

  const mediaTypeMap: Record<ScanMode, MediaLibrary.MediaTypeValue[]> = {
    duplicateFiles:   ['photo', 'video', 'audio'],
    emptyDirectories: [],
    bigFiles:         ['photo', 'video', 'audio'],
    emptyFiles:       ['photo', 'video', 'audio'],
    temporaryFiles:   ['photo', 'video', 'audio'],
    similarImages:    ['photo'],
    similarVideos:    ['video'],
    musicDuplicates:  ['audio'],
    brokenFiles:      ['photo', 'video', 'audio'],
  };

  const mediaTypes = mediaTypeMap[mode] ?? ['photo', 'video', 'audio'];
  if (mediaTypes.length === 0) return buildEmptyResult(mode, startTime, 0);

  // ── Phase 1: Fetch assets ────────────────────────────────────────────────
  const assets = await fetchAllAssets(
    mediaTypes,
    count => onProgress({ processedFiles: count, currentPath: `Loaded ${count} files…` }),
    cancelToken
  );

  if (cancelToken.cancelled) return buildEmptyResult(mode, startTime, 0);

  onProgress({ totalFiles: assets.length, currentPath: 'Processing file info…' });

  // ── Phase 2: Convert to FileInfo in batches ─────────────────────────────
  let files: FileInfo[] = [];
  for (let i = 0; i < assets.length; i += BATCH_SIZE) {
    if (cancelToken.cancelled) break;
    while (pauseToken.paused && !cancelToken.cancelled) {
      await new Promise(r => setTimeout(r, 300));
    }
    const batch = assets.slice(i, i + BATCH_SIZE);
    const converted = await Promise.all(batch.map(assetToFileInfo));
    files.push(...converted);
    onProgress({ processedFiles: Math.min(i + BATCH_SIZE, assets.length) });
    await new Promise(r => setTimeout(r, 0));
  }

  if (cancelToken.cancelled) return buildEmptyResult(mode, startTime, files.length);

  // ── Phase 3: Apply size filters ─────────────────────────────────────────
  if (settings.minFileSizeKB > 0) {
    files = files.filter(f => f.size >= settings.minFileSizeKB * 1024);
  }
  if (settings.maxFileSizeKB > 0) {
    files = files.filter(f => f.size <= settings.maxFileSizeKB * 1024);
  }

  // ── Phase 4: Mode-specific duplicate detection ────────────────────────
  let duplicateGroups: DuplicateGroup[] = [];

  switch (mode) {
    case 'duplicateFiles':
    case 'similarImages':
    case 'similarVideos':
      duplicateGroups = await findDuplicateFiles(files, settings, onProgress, cancelToken, pauseToken);
      break;

    case 'bigFiles':
      duplicateGroups = findBigFiles(files, settings.bigFilesThresholdMB);
      break;

    case 'emptyFiles':
      duplicateGroups = findEmptyFiles(files);
      break;

    case 'temporaryFiles':
      duplicateGroups = findTemporaryFiles(files, settings.tempFileExtensions);
      break;

    case 'brokenFiles':
      duplicateGroups = await findBrokenFiles(files, cancelToken);
      break;

    default:
      duplicateGroups = await findDuplicateFiles(files, settings, onProgress, cancelToken, pauseToken);
  }

  // ── Phase 5: Build result ─────────────────────────────────────────────
  const totalDuplicates = duplicateGroups.reduce((acc, g) => acc + g.files.length - 1, 0);
  const totalWastedSpace = duplicateGroups.reduce((acc, g) => acc + g.wastedSpace, 0);

  onProgress({
    phase: 'complete',
    duplicatesFound: totalDuplicates,
    groupsFound: duplicateGroups.length,
    spaceSaveable: totalWastedSpace,
  });

  return {
    id: generateId(),
    timestamp: Date.now(),
    scanMode: mode,
    duplicateGroups,
    musicDuplicateGroups: [],
    totalDuplicates,
    totalGroups: duplicateGroups.length,
    totalWastedSpace,
    scanDurationMs: Date.now() - startTime,
    totalFilesScanned: files.length,
  };
}

// ─── Find duplicates by hash/size/name ───────────────────────────────────────
async function findDuplicateFiles(
  files: FileInfo[],
  settings: AppSettings,
  onProgress: ScanOptions['onProgress'],
  cancelToken: { cancelled: boolean },
  pauseToken: { paused: boolean }
): Promise<DuplicateGroup[]> {
  if (settings.checkMethod === 'name') {
    return buildDuplicateGroups(groupByName(files) as Map<string, FileInfo[]>, 'name');
  }

  if (settings.checkMethod === 'size') {
    const sizeMap = groupBySize(files);
    const filtered = new Map<string, FileInfo[]>();
    for (const [size, group] of sizeMap.entries()) {
      if (group.length >= 2) filtered.set(String(size), group);
    }
    return buildDuplicateGroups(filtered, 'size');
  }

  // Hash method: pre-group by size, then hash only candidates
  onProgress({ phase: 'hashing', currentPath: 'Grouping by size…' });
  const sizeGroups = groupBySize(files);
  const candidates: FileInfo[] = [];

  for (const group of sizeGroups.values()) {
    if (group.length >= 2) candidates.push(...group);
  }

  if (candidates.length === 0) return [];

  onProgress({
    phase: 'hashing',
    totalFiles: candidates.length,
    hashedFiles: 0,
    currentPath: `Hashing ${candidates.length} candidate files…`,
  });

  const jobs = candidates.map(f => ({ uri: f.uri, size: f.size }));
  const hashResults = await hashBatch(
    jobs,
    settings.hashType,
    done => onProgress({ hashedFiles: done, currentPath: `Hashed ${done}/${candidates.length}…` }),
    cancelToken,
    pauseToken
  );

  if (cancelToken.cancelled) return [];

  onProgress({ phase: 'grouping', currentPath: 'Building duplicate groups…' });

  const hashMap = new Map<string, FileInfo[]>();
  hashResults.forEach((result, idx) => {
    if (!result.hash || result.error || result.hash.startsWith('ERR_') || result.hash.startsWith('UNREADABLE')) return;
    const file = { ...candidates[idx], hash: result.hash };
    const arr = hashMap.get(result.hash) ?? [];
    arr.push(file);
    hashMap.set(result.hash, arr);
  });

  return buildDuplicateGroups(hashMap, 'hash');
}

// ─── Big files (single-file "groups" sorted by size) ─────────────────────────
function findBigFiles(files: FileInfo[], thresholdMB: number): DuplicateGroup[] {
  const threshold = thresholdMB * 1024 * 1024;
  return files
    .filter(f => f.size >= threshold)
    .sort((a, b) => b.size - a.size)
    .map(f => ({
      id: generateId(), size: f.size, files: [f],
      groupKey: f.uri, wastedSpace: 0, groupType: 'size' as const, selected: [],
    }));
}

// ─── Empty files ──────────────────────────────────────────────────────────────
function findEmptyFiles(files: FileInfo[]): DuplicateGroup[] {
  return files
    .filter(f => f.size === 0)
    .map(f => ({
      id: generateId(), size: 0, files: [f],
      groupKey: f.uri, wastedSpace: 0, groupType: 'size' as const, selected: [],
    }));
}

// ─── Temporary files ──────────────────────────────────────────────────────────
function findTemporaryFiles(files: FileInfo[], tempExts: string[]): DuplicateGroup[] {
  return files
    .filter(f => tempExts.some(ext => f.filename.toLowerCase().endsWith(ext)))
    .map(f => ({
      id: generateId(), size: f.size, files: [f],
      groupKey: f.uri, wastedSpace: 0, groupType: 'size' as const, selected: [],
    }));
}

// ─── Broken files (attempt to stat — unreadable = broken) ────────────────────
async function findBrokenFiles(
  files: FileInfo[],
  cancelToken: { cancelled: boolean }
): Promise<DuplicateGroup[]> {
  const broken: DuplicateGroup[] = [];
  for (let i = 0; i < files.length; i++) {
    if (cancelToken.cancelled) break;
    const f = files[i];
    try {
      const info = await FileSystem.getInfoAsync(f.uri);
      if (!info.exists) {
        broken.push({
          id: generateId(), size: f.size, files: [f],
          groupKey: f.uri, wastedSpace: 0, groupType: 'size' as const, selected: [],
        });
      }
    } catch {
      broken.push({
        id: generateId(), size: f.size, files: [f],
        groupKey: f.uri, wastedSpace: 0, groupType: 'size' as const, selected: [],
      });
    }
    if (i % 20 === 19) await new Promise(r => setTimeout(r, 0));
  }
  return broken;
}

// ─── Empty result helper ──────────────────────────────────────────────────────
function buildEmptyResult(mode: ScanMode, startTime: number, filesScanned: number): ScanResult {
  return {
    id: generateId(),
    timestamp: Date.now(),
    scanMode: mode,
    duplicateGroups: [],
    musicDuplicateGroups: [],
    totalDuplicates: 0,
    totalGroups: 0,
    totalWastedSpace: 0,
    scanDurationMs: Date.now() - startTime,
    totalFilesScanned: filesScanned,
  };
}
