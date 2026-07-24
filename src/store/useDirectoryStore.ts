// src/store/useDirectoryStore.ts
import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ScanDirectory } from '../types';

const STORAGE_KEY = '@dupfinder_directories';

interface DirectoryState {
  directories: ScanDirectory[];
  isLoaded: boolean;
  addDirectory: (dir: Omit<ScanDirectory, 'id' | 'addedAt'>) => Promise<void>;
  removeDirectory: (id: string) => Promise<void>;
  toggleReference: (id: string) => Promise<void>;
  toggleExcluded: (id: string) => Promise<void>;
  toggleRecursive: (id: string) => Promise<void>;
  clearDirectories: () => Promise<void>;
  loadDirectories: () => Promise<void>;
  getScanDirectories: () => ScanDirectory[];
  getExcludedDirectories: () => ScanDirectory[];
  getReferenceDirectories: () => ScanDirectory[];
}

const generateId = () => `dir_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

const persistDirectories = async (dirs: ScanDirectory[]) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(dirs));
  } catch (e) {
    console.error('Failed to persist directories:', e);
  }
};

export const useDirectoryStore = create<DirectoryState>((set, get) => ({
  directories: [],
  isLoaded: false,

  loadDirectories: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const dirs: ScanDirectory[] = JSON.parse(raw);
        set({ directories: dirs, isLoaded: true });
      } else {
        set({ isLoaded: true });
      }
    } catch (e) {
      set({ isLoaded: true });
    }
  },

  addDirectory: async (dir) => {
    const existing = get().directories.find(d => d.uri === dir.uri);
    if (existing) return;
    const newDir: ScanDirectory = {
      ...dir,
      id: generateId(),
      addedAt: Date.now(),
    };
    const updated = [...get().directories, newDir];
    set({ directories: updated });
    await persistDirectories(updated);
  },

  removeDirectory: async (id) => {
    const updated = get().directories.filter(d => d.id !== id);
    set({ directories: updated });
    await persistDirectories(updated);
  },

  toggleReference: async (id) => {
    const updated = get().directories.map(d =>
      d.id === id ? { ...d, isReference: !d.isReference, isExcluded: false } : d
    );
    set({ directories: updated });
    await persistDirectories(updated);
  },

  toggleExcluded: async (id) => {
    const updated = get().directories.map(d =>
      d.id === id ? { ...d, isExcluded: !d.isExcluded, isReference: false } : d
    );
    set({ directories: updated });
    await persistDirectories(updated);
  },

  toggleRecursive: async (id) => {
    const updated = get().directories.map(d =>
      d.id === id ? { ...d, recursive: !d.recursive } : d
    );
    set({ directories: updated });
    await persistDirectories(updated);
  },

  clearDirectories: async () => {
    set({ directories: [] });
    await AsyncStorage.removeItem(STORAGE_KEY);
  },

  getScanDirectories: () =>
    get().directories.filter(d => !d.isExcluded && !d.isReference),

  getExcludedDirectories: () =>
    get().directories.filter(d => d.isExcluded),

  getReferenceDirectories: () =>
    get().directories.filter(d => d.isReference),
}));
