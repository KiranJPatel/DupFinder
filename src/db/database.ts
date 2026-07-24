// src/db/database.ts
import * as SQLite from 'expo-sqlite';
import { ScanResult, DuplicateGroup, CleanupAction } from '../types';

const DB_NAME = 'dupfinder.db';
let db: SQLite.SQLiteDatabase | null = null;

export const getDatabase = (): SQLite.SQLiteDatabase => {
  if (!db) {
    db = SQLite.openDatabaseSync(DB_NAME);
  }
  return db;
};

export const initDatabase = async (): Promise<void> => {
  const database = getDatabase();

  // Run each pragma and CREATE TABLE separately for Android compatibility
  await database.execAsync('PRAGMA journal_mode = WAL;');
  await database.execAsync('PRAGMA foreign_keys = ON;');

  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS scan_results (
      id TEXT PRIMARY KEY,
      timestamp INTEGER NOT NULL,
      scan_mode TEXT NOT NULL,
      total_duplicates INTEGER DEFAULT 0,
      total_groups INTEGER DEFAULT 0,
      total_wasted_space INTEGER DEFAULT 0,
      scan_duration_ms INTEGER DEFAULT 0,
      total_files_scanned INTEGER DEFAULT 0,
      data TEXT
    );
  `);

  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS duplicate_groups (
      id TEXT PRIMARY KEY,
      scan_id TEXT NOT NULL,
      hash TEXT,
      size INTEGER NOT NULL,
      file_count INTEGER NOT NULL,
      wasted_space INTEGER NOT NULL,
      group_type TEXT NOT NULL,
      data TEXT
    );
  `);

  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS cleanup_actions (
      id TEXT PRIMARY KEY,
      timestamp INTEGER NOT NULL,
      action TEXT NOT NULL,
      file_count INTEGER NOT NULL,
      space_freed INTEGER NOT NULL,
      files TEXT,
      undone INTEGER DEFAULT 0
    );
  `);

  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS app_cache (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at INTEGER
    );
  `);

  await database.execAsync(
    'CREATE INDEX IF NOT EXISTS idx_scan_results_timestamp ON scan_results(timestamp DESC);'
  );
  await database.execAsync(
    'CREATE INDEX IF NOT EXISTS idx_duplicate_groups_scan_id ON duplicate_groups(scan_id);'
  );
  await database.execAsync(
    'CREATE INDEX IF NOT EXISTS idx_cleanup_actions_timestamp ON cleanup_actions(timestamp DESC);'
  );
};

export const saveScanResult = async (result: ScanResult): Promise<void> => {
  const database = getDatabase();
  await database.withTransactionAsync(async () => {
    await database.runAsync(
      `INSERT OR REPLACE INTO scan_results
        (id, timestamp, scan_mode, total_duplicates, total_groups,
         total_wasted_space, scan_duration_ms, total_files_scanned, data)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        result.id,
        result.timestamp,
        result.scanMode,
        result.totalDuplicates,
        result.totalGroups,
        result.totalWastedSpace,
        result.scanDurationMs,
        result.totalFilesScanned,
        JSON.stringify({ musicDuplicateGroups: result.musicDuplicateGroups }),
      ]
    );

    for (const group of result.duplicateGroups) {
      await database.runAsync(
        `INSERT OR REPLACE INTO duplicate_groups
          (id, scan_id, hash, size, file_count, wasted_space, group_type, data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          group.id,
          result.id,
          group.hash ?? null,
          group.size,
          group.files.length,
          group.wastedSpace,
          group.groupType,
          JSON.stringify(group.files),
        ]
      );
    }
  });
};

export const getScanHistory = async (): Promise<ScanResult[]> => {
  const database = getDatabase();
  const rows = await database.getAllAsync<{
    id: string; timestamp: number; scan_mode: string;
    total_duplicates: number; total_groups: number; total_wasted_space: number;
    scan_duration_ms: number; total_files_scanned: number; data: string;
  }>('SELECT * FROM scan_results ORDER BY timestamp DESC LIMIT 50');

  return rows.map(row => ({
    id: row.id,
    timestamp: row.timestamp,
    scanMode: row.scan_mode as any,
    totalDuplicates: row.total_duplicates,
    totalGroups: row.total_groups,
    totalWastedSpace: row.total_wasted_space,
    scanDurationMs: row.scan_duration_ms,
    totalFilesScanned: row.total_files_scanned,
    duplicateGroups: [],
    musicDuplicateGroups: [],
  }));
};

export const getScanResultById = async (id: string): Promise<ScanResult | null> => {
  const database = getDatabase();
  const row = await database.getFirstAsync<{
    id: string; timestamp: number; scan_mode: string;
    total_duplicates: number; total_groups: number; total_wasted_space: number;
    scan_duration_ms: number; total_files_scanned: number; data: string;
  }>('SELECT * FROM scan_results WHERE id = ?', [id]);

  if (!row) return null;

  const groups = await database.getAllAsync<{
    id: string; hash: string; size: number;
    file_count: number; wasted_space: number; group_type: string; data: string;
  }>('SELECT * FROM duplicate_groups WHERE scan_id = ?', [id]);

  const duplicateGroups: DuplicateGroup[] = groups.map(g => ({
    id: g.id,
    hash: g.hash,
    size: g.size,
    wastedSpace: g.wasted_space,
    groupType: g.group_type as any,
    groupKey: g.hash ?? g.id,
    files: JSON.parse(g.data ?? '[]'),
    selected: [],
  }));

  const extraData = (() => {
    try { return JSON.parse(row.data ?? '{}'); } catch { return {}; }
  })();

  return {
    id: row.id,
    timestamp: row.timestamp,
    scanMode: row.scan_mode as any,
    totalDuplicates: row.total_duplicates,
    totalGroups: row.total_groups,
    totalWastedSpace: row.total_wasted_space,
    scanDurationMs: row.scan_duration_ms,
    totalFilesScanned: row.total_files_scanned,
    duplicateGroups,
    musicDuplicateGroups: extraData.musicDuplicateGroups ?? [],
  };
};

export const deleteScanResult = async (id: string): Promise<void> => {
  const database = getDatabase();
  await database.runAsync('DELETE FROM scan_results WHERE id = ?', [id]);
};

export const saveCleanupAction = async (action: CleanupAction): Promise<void> => {
  const database = getDatabase();
  await database.runAsync(
    `INSERT INTO cleanup_actions (id, timestamp, action, file_count, space_freed, files, undone)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      action.id,
      action.timestamp,
      action.action,
      action.fileCount,
      action.spaceFreed,
      JSON.stringify(action.files),
      action.undone ? 1 : 0,
    ]
  );
};

export const getCleanupHistory = async (): Promise<CleanupAction[]> => {
  const database = getDatabase();
  const rows = await database.getAllAsync<{
    id: string; timestamp: number; action: string;
    file_count: number; space_freed: number; files: string; undone: number;
  }>('SELECT * FROM cleanup_actions ORDER BY timestamp DESC LIMIT 100');

  return rows.map(row => ({
    id: row.id,
    timestamp: row.timestamp,
    action: row.action as any,
    fileCount: row.file_count,
    spaceFreed: row.space_freed,
    files: (() => { try { return JSON.parse(row.files ?? '[]'); } catch { return []; } })(),
    undone: row.undone === 1,
  }));
};

export const setCacheValue = async (key: string, value: string): Promise<void> => {
  const database = getDatabase();
  await database.runAsync(
    `INSERT OR REPLACE INTO app_cache (key, value, updated_at) VALUES (?, ?, ?)`,
    [key, value, Date.now()]
  );
};

export const getCacheValue = async (key: string): Promise<string | null> => {
  const database = getDatabase();
  try {
    const row = await database.getFirstAsync<{ value: string }>(
      'SELECT value FROM app_cache WHERE key = ?', [key]
    );
    return row?.value ?? null;
  } catch {
    return null;
  }
};

export const clearAllData = async (): Promise<void> => {
  const database = getDatabase();
  await database.withTransactionAsync(async () => {
    await database.runAsync('DELETE FROM scan_results');
    await database.runAsync('DELETE FROM duplicate_groups');
    await database.runAsync('DELETE FROM cleanup_actions');
    await database.runAsync('DELETE FROM app_cache');
  });
};
