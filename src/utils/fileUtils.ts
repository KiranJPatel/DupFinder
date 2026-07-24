// src/utils/fileUtils.ts
import { FileInfo } from '../types';

export function getMediaTypeIcon(file: FileInfo): string {
  switch (file.mediaType) {
    case 'photo': return 'image';
    case 'video': return 'film';
    case 'audio': return 'music';
    default: return 'file-o';
  }
}

export function getFileTypeColor(file: FileInfo): string {
  switch (file.mediaType) {
    case 'photo': return '#4CAF50';
    case 'video': return '#2196F3';
    case 'audio': return '#FF9800';
    default: return '#9E9E9E';
  }
}

export function sortFilesByDate(files: FileInfo[], desc = true): FileInfo[] {
  return [...files].sort((a, b) =>
    desc ? b.modificationTime - a.modificationTime : a.modificationTime - b.modificationTime
  );
}

export function sortFilesBySize(files: FileInfo[], desc = true): FileInfo[] {
  return [...files].sort((a, b) =>
    desc ? b.size - a.size : a.size - b.size
  );
}

export function groupFilesByAlbum(files: FileInfo[]): Map<string, FileInfo[]> {
  const map = new Map<string, FileInfo[]>();
  for (const f of files) {
    const album = f.albumName ?? 'Unknown';
    const existing = map.get(album) ?? [];
    existing.push(f);
    map.set(album, existing);
  }
  return map;
}

export function isImageFile(file: FileInfo): boolean {
  return file.mediaType === 'photo';
}

export function isVideoFile(file: FileInfo): boolean {
  return file.mediaType === 'video';
}

export function isAudioFile(file: FileInfo): boolean {
  return file.mediaType === 'audio';
}
