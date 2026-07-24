// src/services/MusicScanner.ts
import * as MediaLibrary from 'expo-media-library';
import { MusicFileInfo, MusicDuplicateGroup, MusicSearchFields, AppSettings } from '../types';
import { similarityScore } from './HashService';

const SIMILARITY_THRESHOLD = 0.85;
const generateId = () => `music_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

// ─── Fetch all audio assets ───────────────────────────────────────────────────
export async function fetchAllAudioAssets(
  onProgress: (count: number) => void,
  cancelToken: { cancelled: boolean }
): Promise<MediaLibrary.Asset[]> {
  const assets: MediaLibrary.Asset[] = [];
  let after: string | undefined;
  let hasMore = true;

  while (hasMore && !cancelToken.cancelled) {
    const page = await MediaLibrary.getAssetsAsync({
      mediaType: ['audio'],
      first: 500,
      after,
      sortBy: [MediaLibrary.SortBy.default],
    });
    assets.push(...page.assets);
    after = page.endCursor;
    hasMore = page.hasNextPage;
    onProgress(assets.length);
    await new Promise(r => setTimeout(r, 0));
  }

  return assets;
}

// ─── Parse music metadata from asset ─────────────────────────────────────────
// expo-av does not provide ID3 tags on all platforms.
// We derive metadata from filename heuristics and MediaLibrary album info.
function parseMetadataFromAsset(asset: MediaLibrary.Asset): MusicFileInfo {
  const filename = asset.filename;
  const nameParts = filename.replace(/\.(mp3|flac|aac|ogg|m4a|wav|wma|opus)$/i, '').split(' - ');

  let artist: string | undefined;
  let title: string | undefined;
  let album: string | undefined;

  if (nameParts.length >= 2) {
    artist = nameParts[0].trim();
    title = nameParts.slice(1).join(' - ').trim();
  } else {
    title = nameParts[0].trim();
  }

  // Duration from MediaLibrary asset
  const duration = asset.duration ? Math.round(asset.duration) : undefined;

  return {
    id: asset.id,
    uri: asset.uri,
    filename,
    size: asset.fileSize ?? 0,
    modificationTime: asset.modificationTime,
    mediaType: 'audio',
    title,
    artist,
    album,
    duration,
  };
}

// ─── Build match key from metadata ────────────────────────────────────────────
function buildMatchKey(file: MusicFileInfo, fields: MusicSearchFields): string {
  const parts: string[] = [];
  if (fields.title && file.title) parts.push(`T:${file.title.toLowerCase().trim()}`);
  if (fields.artist && file.artist) parts.push(`A:${file.artist.toLowerCase().trim()}`);
  if (fields.album && file.album) parts.push(`AL:${file.album.toLowerCase().trim()}`);
  if (fields.year && file.year) parts.push(`Y:${file.year}`);
  if (fields.genre && file.genre) parts.push(`G:${file.genre?.toLowerCase().trim()}`);
  if (fields.duration && file.duration) {
    // Group by duration within 5 seconds
    parts.push(`D:${Math.round((file.duration ?? 0) / 5) * 5}`);
  }
  return parts.join('|') || `UNKNOWN_${file.filename}`;
}

// ─── Exact matching ───────────────────────────────────────────────────────────
function findExactDuplicates(
  files: MusicFileInfo[],
  fields: MusicSearchFields
): MusicDuplicateGroup[] {
  const map = new Map<string, MusicFileInfo[]>();

  for (const file of files) {
    const key = buildMatchKey(file, fields);
    const existing = map.get(key) ?? [];
    existing.push(file);
    map.set(key, existing);
  }

  const groups: MusicDuplicateGroup[] = [];
  for (const [key, group] of map.entries()) {
    if (group.length < 2) continue;
    const maxSize = Math.max(...group.map(f => f.size));
    groups.push({
      id: generateId(),
      files: group,
      matchKey: key,
      wastedSpace: group.reduce((acc, f) => acc + f.size, 0) - maxSize,
      selected: [],
    });
  }

  return groups;
}

// ─── Approximate matching ─────────────────────────────────────────────────────
function findApproximateDuplicates(
  files: MusicFileInfo[],
  fields: MusicSearchFields
): MusicDuplicateGroup[] {
  const matched = new Set<string>();
  const groups: MusicDuplicateGroup[] = [];

  for (let i = 0; i < files.length; i++) {
    if (matched.has(files[i].id)) continue;
    const group: MusicFileInfo[] = [files[i]];

    for (let j = i + 1; j < files.length; j++) {
      if (matched.has(files[j].id)) continue;

      let score = 0;
      let checks = 0;

      if (fields.title && files[i].title && files[j].title) {
        score += similarityScore(files[i].title!, files[j].title!);
        checks++;
      }
      if (fields.artist && files[i].artist && files[j].artist) {
        score += similarityScore(files[i].artist!, files[j].artist!);
        checks++;
      }
      if (fields.duration && files[i].duration && files[j].duration) {
        const diff = Math.abs((files[i].duration ?? 0) - (files[j].duration ?? 0));
        score += diff <= 10 ? 1 : diff <= 30 ? 0.5 : 0;
        checks++;
      }

      if (checks > 0 && score / checks >= SIMILARITY_THRESHOLD) {
        group.push(files[j]);
        matched.add(files[j].id);
      }
    }

    if (group.length >= 2) {
      matched.add(files[i].id);
      const maxSize = Math.max(...group.map(f => f.size));
      const key = buildMatchKey(files[i], fields);
      groups.push({
        id: generateId(),
        files: group,
        matchKey: `~${key}`,
        wastedSpace: group.reduce((acc, f) => acc + f.size, 0) - maxSize,
        selected: [],
      });
    }
  }

  return groups;
}

// ─── Main music scan ──────────────────────────────────────────────────────────
export async function scanMusicDuplicates(
  settings: AppSettings,
  onProgress: (update: { processedFiles?: number; totalFiles?: number; currentPath?: string }) => void,
  cancelToken: { cancelled: boolean },
  pauseToken: { paused: boolean }
): Promise<MusicDuplicateGroup[]> {
  onProgress({ currentPath: 'Loading music library...' });

  const assets = await fetchAllAudioAssets(
    (count) => onProgress({ processedFiles: count, currentPath: `Found ${count} audio files...` }),
    cancelToken
  );

  if (cancelToken.cancelled) return [];

  onProgress({ totalFiles: assets.length, currentPath: 'Parsing metadata...' });

  const musicFiles: MusicFileInfo[] = [];
  for (let i = 0; i < assets.length; i += 50) {
    if (cancelToken.cancelled) break;
    while (pauseToken.paused) {
      await new Promise(r => setTimeout(r, 200));
      if (cancelToken.cancelled) break;
    }

    const batch = assets.slice(i, i + 50);
    const parsed = batch.map(parseMetadataFromAsset);
    musicFiles.push(...parsed);

    onProgress({ processedFiles: Math.min(i + 50, assets.length) });
    await new Promise(r => setTimeout(r, 0));
  }

  if (cancelToken.cancelled) return [];

  onProgress({ currentPath: 'Finding duplicates...' });

  const { musicFields, approximateMatching } = settings;

  const exactGroups = findExactDuplicates(musicFiles, musicFields);

  if (!approximateMatching) return exactGroups;

  // Also run approximate on files not already in exact groups
  const exactFileIds = new Set(exactGroups.flatMap(g => g.files.map(f => f.id)));
  const remaining = musicFiles.filter(f => !exactFileIds.has(f.id));
  const approxGroups = findApproximateDuplicates(remaining, musicFields);

  return [...exactGroups, ...approxGroups];
}
