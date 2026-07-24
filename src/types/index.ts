// src/types/index.ts

export type HashType = 'blake3' | 'crc32' | 'xxh3';
export type CheckMethod = 'hash' | 'size' | 'name';

export type ScanMode =
  | 'duplicateFiles'
  | 'emptyDirectories'
  | 'bigFiles'
  | 'emptyFiles'
  | 'temporaryFiles'
  | 'similarImages'
  | 'similarVideos'
  | 'musicDuplicates'
  | 'brokenFiles';

export type ScanPhase =
  | 'idle'
  | 'scanning'
  | 'hashing'
  | 'grouping'
  | 'complete'
  | 'paused'
  | 'cancelled'
  | 'error';

export type MediaType = 'photo' | 'video' | 'audio' | 'unknown';

export interface FileInfo {
  id: string;
  uri: string;
  filename: string;
  size: number;
  modificationTime: number;
  hash?: string;
  mediaType?: MediaType;
  mimeType?: string;
  isReference?: boolean;
  albumId?: string;
  albumName?: string;
}

export interface MusicFileInfo extends FileInfo {
  title?: string;
  artist?: string;
  album?: string;
  year?: string;
  genre?: string;
  bitrate?: number;
  duration?: number;
}

export interface DuplicateGroup {
  id: string;
  hash?: string;
  size: number;
  files: FileInfo[];
  groupKey: string;
  wastedSpace: number;
  groupType: CheckMethod;
  selected: string[]; // ids of files selected for deletion
}

export interface MusicDuplicateGroup {
  id: string;
  files: MusicFileInfo[];
  matchKey: string;
  wastedSpace: number;
  selected: string[];
}

export interface ScanProgress {
  phase: ScanPhase;
  totalFiles: number;
  processedFiles: number;
  hashedFiles: number;
  currentPath: string;
  duplicatesFound: number;
  groupsFound: number;
  spaceSaveable: number;
  errorMessage?: string;
}

export interface ScanDirectory {
  id: string;
  uri: string;
  displayName: string;
  isReference: boolean;
  isExcluded: boolean;
  recursive: boolean;
  addedAt: number;
}

export interface AppSettings {
  checkMethod: CheckMethod;
  hashType: HashType;
  recursive: boolean;
  minFileSizeKB: number;
  maxFileSizeKB: number;
  includeHidden: boolean;
  approximateMatching: boolean;
  darkTheme: boolean;
  musicFields: MusicSearchFields;
  bigFilesThresholdMB: number;
  tempFileExtensions: string[];
}

export interface MusicSearchFields {
  title: boolean;
  artist: boolean;
  album: boolean;
  year: boolean;
  bitrate: boolean;
  genre: boolean;
  duration: boolean;
}

export interface ScanResult {
  id: string;
  timestamp: number;
  scanMode: ScanMode;
  duplicateGroups: DuplicateGroup[];
  musicDuplicateGroups: MusicDuplicateGroup[];
  totalDuplicates: number;
  totalGroups: number;
  totalWastedSpace: number;
  scanDurationMs: number;
  totalFilesScanned: number;
}

export interface CleanupAction {
  id: string;
  timestamp: number;
  action: 'delete' | 'trash';
  fileCount: number;
  spaceFreed: number;
  files: string[];
  undone: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  checkMethod: 'hash',
  hashType: 'blake3',
  recursive: true,
  minFileSizeKB: 0,
  maxFileSizeKB: 0,
  includeHidden: false,
  approximateMatching: false,
  darkTheme: true,
  bigFilesThresholdMB: 50,
  musicFields: {
    title: true,
    artist: true,
    album: false,
    year: false,
    bitrate: false,
    genre: false,
    duration: false,
  },
  tempFileExtensions: [
    '.tmp', '.temp', '.bak', '.old', '.cache',
    '.log', '.dmp', '.thumbs', '.ds_store',
  ],
};

export const SCAN_MODE_INFO: Record<ScanMode, { label: string; icon: string; description: string }> = {
  duplicateFiles:    { label: 'Duplicate Files',    icon: 'copy',          description: 'Find identical files by content' },
  emptyDirectories:  { label: 'Empty Directories',  icon: 'folder-open',   description: 'Find empty folders' },
  bigFiles:          { label: 'Big Files',           icon: 'database',      description: 'Find largest files' },
  emptyFiles:        { label: 'Empty Files',         icon: 'file-o',        description: 'Find zero-byte files' },
  temporaryFiles:    { label: 'Temporary Files',     icon: 'trash',         description: 'Find temp and cache files' },
  similarImages:     { label: 'Similar Images',      icon: 'image',         description: 'Find visually similar images' },
  similarVideos:     { label: 'Similar Videos',      icon: 'film',          description: 'Find similar video files' },
  musicDuplicates:   { label: 'Music Duplicates',    icon: 'music',         description: 'Find duplicate music by metadata' },
  brokenFiles:       { label: 'Broken Files',        icon: 'exclamation-triangle', description: 'Find corrupted or inaccessible files' },
};
