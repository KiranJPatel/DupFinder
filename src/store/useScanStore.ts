// src/store/useScanStore.ts
import { create } from 'zustand';
import {
  ScanMode,
  ScanProgress,
  ScanResult,
  DuplicateGroup,
  MusicDuplicateGroup,
  FileInfo,
} from '../types';

interface ScanState {
  // Current scan
  activeScanMode: ScanMode;
  progress: ScanProgress;
  isScanning: boolean;
  isPaused: boolean;
  cancelToken: { cancelled: boolean };
  pauseToken: { paused: boolean };

  // Results
  currentResult: ScanResult | null;
  scanHistory: ScanResult[];

  // Selection
  selectedFiles: Set<string>;
  selectedGroups: Set<string>;

  // Actions
  setActiveScanMode: (mode: ScanMode) => void;
  updateProgress: (p: Partial<ScanProgress>) => void;
  startScan: () => { cancelToken: { cancelled: boolean }; pauseToken: { paused: boolean } };
  pauseScan: () => void;
  resumeScan: () => void;
  cancelScan: () => void;
  completeScan: (result: ScanResult) => void;
  clearResults: () => void;

  // Selection
  toggleFileSelection: (fileId: string, groupId: string) => void;
  toggleGroupSelection: (groupId: string) => void;
  selectSmartKeepNewest: () => void;
  selectSmartKeepOldest: () => void;
  selectSmartKeepReference: (referenceUris: string[]) => void;
  clearSelection: () => void;

  // Group mutation
  updateGroup: (groupId: string, updated: Partial<DuplicateGroup>) => void;
  removeFilesFromGroup: (groupId: string, fileIds: string[]) => void;
  removeGroup: (groupId: string) => void;

  // History
  addToHistory: (result: ScanResult) => void;
  clearHistory: () => void;
}

const initialProgress: ScanProgress = {
  phase: 'idle',
  totalFiles: 0,
  processedFiles: 0,
  hashedFiles: 0,
  currentPath: '',
  duplicatesFound: 0,
  groupsFound: 0,
  spaceSaveable: 0,
};

export const useScanStore = create<ScanState>((set, get) => ({
  activeScanMode: 'duplicateFiles',
  progress: initialProgress,
  isScanning: false,
  isPaused: false,
  cancelToken: { cancelled: false },
  pauseToken: { paused: false },
  currentResult: null,
  scanHistory: [],
  selectedFiles: new Set(),
  selectedGroups: new Set(),

  setActiveScanMode: (mode) => set({ activeScanMode: mode }),

  updateProgress: (p) =>
    set(state => ({ progress: { ...state.progress, ...p } })),

  startScan: () => {
    const cancelToken = { cancelled: false };
    const pauseToken = { paused: false };
    set({
      isScanning: true,
      isPaused: false,
      cancelToken,
      pauseToken,
      currentResult: null,
      selectedFiles: new Set(),
      selectedGroups: new Set(),
      progress: { ...initialProgress, phase: 'scanning' },
    });
    return { cancelToken, pauseToken };
  },

  pauseScan: () => {
    get().pauseToken.paused = true;
    set(state => ({
      isPaused: true,
      progress: { ...state.progress, phase: 'paused' },
    }));
  },

  resumeScan: () => {
    get().pauseToken.paused = false;
    set(state => ({
      isPaused: false,
      progress: { ...state.progress, phase: 'scanning' },
    }));
  },

  cancelScan: () => {
    get().cancelToken.cancelled = true;
    get().pauseToken.paused = false;
    set(state => ({
      isScanning: false,
      isPaused: false,
      progress: { ...state.progress, phase: 'cancelled' },
    }));
  },

  completeScan: (result) => {
    set(state => ({
      isScanning: false,
      isPaused: false,
      currentResult: result,
      progress: {
        ...state.progress,
        phase: 'complete',
        duplicatesFound: result.totalDuplicates,
        groupsFound: result.totalGroups,
        spaceSaveable: result.totalWastedSpace,
      },
      scanHistory: [result, ...state.scanHistory].slice(0, 20),
    }));
  },

  clearResults: () =>
    set({ currentResult: null, selectedFiles: new Set(), selectedGroups: new Set(), progress: initialProgress }),

  toggleFileSelection: (fileId, groupId) =>
    set(state => {
      const newSelected = new Set(state.selectedFiles);
      if (newSelected.has(fileId)) {
        newSelected.delete(fileId);
      } else {
        newSelected.add(fileId);
      }
      return { selectedFiles: newSelected };
    }),

  toggleGroupSelection: (groupId) =>
    set(state => {
      const result = state.currentResult;
      if (!result) return {};
      const group = result.duplicateGroups.find(g => g.id === groupId);
      if (!group) return {};
      const newSelected = new Set(state.selectedFiles);
      const allSelected = group.files.slice(1).every(f => newSelected.has(f.id));
      if (allSelected) {
        group.files.slice(1).forEach(f => newSelected.delete(f.id));
      } else {
        group.files.slice(1).forEach(f => newSelected.add(f.id));
      }
      return { selectedFiles: newSelected };
    }),

  selectSmartKeepNewest: () =>
    set(state => {
      const result = state.currentResult;
      if (!result) return {};
      const newSelected = new Set<string>();
      result.duplicateGroups.forEach(group => {
        const sorted = [...group.files].sort((a, b) => b.modificationTime - a.modificationTime);
        sorted.slice(1).forEach(f => newSelected.add(f.id));
      });
      return { selectedFiles: newSelected };
    }),

  selectSmartKeepOldest: () =>
    set(state => {
      const result = state.currentResult;
      if (!result) return {};
      const newSelected = new Set<string>();
      result.duplicateGroups.forEach(group => {
        const sorted = [...group.files].sort((a, b) => a.modificationTime - b.modificationTime);
        sorted.slice(1).forEach(f => newSelected.add(f.id));
      });
      return { selectedFiles: newSelected };
    }),

  selectSmartKeepReference: (referenceUris) =>
    set(state => {
      const result = state.currentResult;
      if (!result) return {};
      const newSelected = new Set<string>();
      result.duplicateGroups.forEach(group => {
        const hasRef = group.files.some(f => referenceUris.some(r => f.uri.startsWith(r)));
        if (hasRef) {
          group.files.filter(f => !referenceUris.some(r => f.uri.startsWith(r)))
            .forEach(f => newSelected.add(f.id));
        } else {
          group.files.slice(1).forEach(f => newSelected.add(f.id));
        }
      });
      return { selectedFiles: newSelected };
    }),

  clearSelection: () => set({ selectedFiles: new Set(), selectedGroups: new Set() }),

  updateGroup: (groupId, updated) =>
    set(state => {
      if (!state.currentResult) return {};
      return {
        currentResult: {
          ...state.currentResult,
          duplicateGroups: state.currentResult.duplicateGroups.map(g =>
            g.id === groupId ? { ...g, ...updated } : g
          ),
        },
      };
    }),

  removeFilesFromGroup: (groupId, fileIds) =>
    set(state => {
      if (!state.currentResult) return {};
      const groups = state.currentResult.duplicateGroups
        .map(g => {
          if (g.id !== groupId) return g;
          const remaining = g.files.filter(f => !fileIds.includes(f.id));
          return { ...g, files: remaining };
        })
        .filter(g => g.files.length > 1);

      const totalDuplicates = groups.reduce((acc, g) => acc + g.files.length - 1, 0);
      const totalWastedSpace = groups.reduce((acc, g) => acc + g.size * (g.files.length - 1), 0);

      return {
        currentResult: {
          ...state.currentResult,
          duplicateGroups: groups,
          totalGroups: groups.length,
          totalDuplicates,
          totalWastedSpace,
        },
      };
    }),

  removeGroup: (groupId) =>
    set(state => {
      if (!state.currentResult) return {};
      const groups = state.currentResult.duplicateGroups.filter(g => g.id !== groupId);
      return {
        currentResult: {
          ...state.currentResult,
          duplicateGroups: groups,
          totalGroups: groups.length,
          totalDuplicates: groups.reduce((acc, g) => acc + g.files.length - 1, 0),
          totalWastedSpace: groups.reduce((acc, g) => acc + g.size * (g.files.length - 1), 0),
        },
      };
    }),

  addToHistory: (result) =>
    set(state => ({
      scanHistory: [result, ...state.scanHistory].slice(0, 20),
    })),

  clearHistory: () => set({ scanHistory: [] }),
}));
