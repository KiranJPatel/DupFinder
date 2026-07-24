// src/store/useSettingsStore.ts
import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings, DEFAULT_SETTINGS, CheckMethod, HashType, MusicSearchFields } from '../types';

const STORAGE_KEY = '@dupfinder_settings';

interface SettingsState {
  settings: AppSettings;
  isLoaded: boolean;
  loadSettings: () => Promise<void>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  setCheckMethod: (method: CheckMethod) => Promise<void>;
  setHashType: (hashType: HashType) => Promise<void>;
  setRecursive: (val: boolean) => Promise<void>;
  setApproximateMatching: (val: boolean) => Promise<void>;
  updateMusicFields: (fields: Partial<MusicSearchFields>) => Promise<void>;
  resetSettings: () => Promise<void>;
}

const persist = async (settings: AppSettings) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error('Failed to persist settings:', e);
  }
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  isLoaded: false,

  loadSettings: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as AppSettings;
        set({ settings: { ...DEFAULT_SETTINGS, ...saved }, isLoaded: true });
      } else {
        set({ isLoaded: true });
      }
    } catch {
      set({ isLoaded: true });
    }
  },

  updateSettings: async (partial) => {
    const updated = { ...get().settings, ...partial };
    set({ settings: updated });
    await persist(updated);
  },

  setCheckMethod: async (method) => {
    const updated = { ...get().settings, checkMethod: method };
    set({ settings: updated });
    await persist(updated);
  },

  setHashType: async (hashType) => {
    const updated = { ...get().settings, hashType };
    set({ settings: updated });
    await persist(updated);
  },

  setRecursive: async (val) => {
    const updated = { ...get().settings, recursive: val };
    set({ settings: updated });
    await persist(updated);
  },

  setApproximateMatching: async (val) => {
    const updated = { ...get().settings, approximateMatching: val };
    set({ settings: updated });
    await persist(updated);
  },

  updateMusicFields: async (fields) => {
    const updated = {
      ...get().settings,
      musicFields: { ...get().settings.musicFields, ...fields },
    };
    set({ settings: updated });
    await persist(updated);
  },

  resetSettings: async () => {
    set({ settings: DEFAULT_SETTINGS });
    await AsyncStorage.removeItem(STORAGE_KEY);
  },
}));
