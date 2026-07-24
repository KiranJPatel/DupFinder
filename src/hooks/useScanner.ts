// src/hooks/useScanner.ts
import { useCallback } from 'react';
import { useScanStore } from '../store/useScanStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useDirectoryStore } from '../store/useDirectoryStore';
import { runScan } from '../services/FileScanner';
import { scanMusicDuplicates } from '../services/MusicScanner';
import { saveScanResult } from '../db/database';
import { ScanMode, ScanResult } from '../types';

export function useScanner() {
  const {
    activeScanMode,
    startScan,
    pauseScan,
    resumeScan,
    cancelScan,
    completeScan,
    updateProgress,
    isScanning,
    isPaused,
  } = useScanStore();

  const { settings } = useSettingsStore();
  const { directories } = useDirectoryStore();

  const startNewScan = useCallback(async (mode?: ScanMode) => {
    const scanMode = mode ?? activeScanMode;
    const { cancelToken, pauseToken } = startScan();

    try {
      let result: ScanResult;

      if (scanMode === 'musicDuplicates') {
        updateProgress({ phase: 'scanning', currentPath: 'Starting music scan...' });
        const musicGroups = await scanMusicDuplicates(
          settings,
          (update) => updateProgress(update as any),
          cancelToken,
          pauseToken
        );

        result = {
          id: `result_${Date.now()}`,
          timestamp: Date.now(),
          scanMode,
          duplicateGroups: [],
          musicDuplicateGroups: musicGroups,
          totalDuplicates: musicGroups.reduce((acc, g) => acc + g.files.length - 1, 0),
          totalGroups: musicGroups.length,
          totalWastedSpace: musicGroups.reduce((acc, g) => acc + g.wastedSpace, 0),
          scanDurationMs: 0,
          totalFilesScanned: musicGroups.reduce((acc, g) => acc + g.files.length, 0),
        };
      } else {
        result = await runScan({
          mode: scanMode,
          settings,
          directories,
          onProgress: (update) => updateProgress(update as any),
          cancelToken,
          pauseToken,
        });
      }

      if (!cancelToken.cancelled) {
        completeScan(result);
        await saveScanResult(result).catch(console.error);
      }
    } catch (e: any) {
      updateProgress({ phase: 'error', errorMessage: e?.message ?? 'Scan failed' });
      console.error('Scan error:', e);
    }
  }, [activeScanMode, settings, directories, startScan, completeScan, updateProgress]);

  return {
    startNewScan,
    pauseScan,
    resumeScan,
    cancelScan,
    isScanning,
    isPaused,
  };
}
