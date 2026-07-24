// src/services/FileActions.ts
import * as MediaLibrary from 'expo-media-library';
import * as FileSystem from 'expo-file-system';
import { FileInfo, CleanupAction } from '../types';
import { saveCleanupAction } from '../db/database';

const generateId = () => `action_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

export interface DeleteResult {
  deletedCount: number;
  failedCount: number;
  spaceFreed: number;
  errors: Array<{ uri: string; error: string }>;
}

// ─── Delete files via MediaLibrary (proper way on Android) ────────────────────
export async function deleteFiles(files: FileInfo[]): Promise<DeleteResult> {
  const result: DeleteResult = {
    deletedCount: 0,
    failedCount: 0,
    spaceFreed: 0,
    errors: [],
  };

  const assetIds = files.map(f => f.id).filter(Boolean);

  if (assetIds.length === 0) return result;

  try {
    const deleteResult = await MediaLibrary.deleteAssetsAsync(assetIds);
    if (deleteResult) {
      result.deletedCount = assetIds.length;
      result.spaceFreed = files.reduce((acc, f) => acc + (f.size ?? 0), 0);
    } else {
      // Partial failure — try one by one
      for (const file of files) {
        try {
          const ok = await MediaLibrary.deleteAssetsAsync([file.id]);
          if (ok) {
            result.deletedCount++;
            result.spaceFreed += file.size ?? 0;
          } else {
            result.failedCount++;
            result.errors.push({ uri: file.uri, error: 'Delete returned false' });
          }
        } catch (e: any) {
          result.failedCount++;
          result.errors.push({ uri: file.uri, error: e?.message ?? 'Unknown error' });
        }
      }
    }
  } catch (e: any) {
    // Bulk delete failed — try individually
    for (const file of files) {
      try {
        await MediaLibrary.deleteAssetsAsync([file.id]);
        result.deletedCount++;
        result.spaceFreed += file.size ?? 0;
      } catch (inner: any) {
        result.failedCount++;
        result.errors.push({ uri: file.uri, error: inner?.message ?? 'Unknown' });
      }
    }
  }

  // Log action to DB
  if (result.deletedCount > 0) {
    const action: CleanupAction = {
      id: generateId(),
      timestamp: Date.now(),
      action: 'delete',
      fileCount: result.deletedCount,
      spaceFreed: result.spaceFreed,
      files: files.map(f => f.uri),
      undone: false,
    };
    await saveCleanupAction(action).catch(console.error);
  }

  return result;
}

// ─── Move to cache (soft delete / trash simulation) ───────────────────────────
export async function trashFiles(files: FileInfo[]): Promise<DeleteResult> {
  const result: DeleteResult = {
    deletedCount: 0,
    failedCount: 0,
    spaceFreed: 0,
    errors: [],
  };

  const trashDir = `${FileSystem.cacheDirectory}dupfinder_trash/`;
  await FileSystem.makeDirectoryAsync(trashDir, { intermediates: true }).catch(() => {});

  for (const file of files) {
    try {
      const destName = `${Date.now()}_${file.filename}`;
      const dest = `${trashDir}${destName}`;

      await FileSystem.copyAsync({ from: file.uri, to: dest });

      // Now delete original from MediaLibrary
      try {
        await MediaLibrary.deleteAssetsAsync([file.id]);
        result.deletedCount++;
        result.spaceFreed += file.size ?? 0;
      } catch {
        // Original deletion failed — remove our copy too
        await FileSystem.deleteAsync(dest, { idempotent: true });
        result.failedCount++;
        result.errors.push({ uri: file.uri, error: 'Could not delete original' });
      }
    } catch (e: any) {
      result.failedCount++;
      result.errors.push({ uri: file.uri, error: e?.message ?? 'Copy failed' });
    }
  }

  if (result.deletedCount > 0) {
    const action: CleanupAction = {
      id: generateId(),
      timestamp: Date.now(),
      action: 'trash',
      fileCount: result.deletedCount,
      spaceFreed: result.spaceFreed,
      files: files.map(f => f.uri),
      undone: false,
    };
    await saveCleanupAction(action).catch(console.error);
  }

  return result;
}

// ─── Get trash size ───────────────────────────────────────────────────────────
export async function getTrashSize(): Promise<number> {
  const trashDir = `${FileSystem.cacheDirectory}dupfinder_trash/`;
  try {
    const info = await FileSystem.getInfoAsync(trashDir, { size: true });
    if (info.exists && info.size !== undefined) return info.size;
    return 0;
  } catch {
    return 0;
  }
}

// ─── Clear trash ──────────────────────────────────────────────────────────────
export async function clearTrash(): Promise<void> {
  const trashDir = `${FileSystem.cacheDirectory}dupfinder_trash/`;
  await FileSystem.deleteAsync(trashDir, { idempotent: true });
}

// ─── Verify file still exists ─────────────────────────────────────────────────
export async function verifyFileExists(uri: string): Promise<boolean> {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return info.exists;
  } catch {
    return false;
  }
}
