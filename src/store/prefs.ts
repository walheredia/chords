import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Key, Notation } from '../lib/transpose';

export type Theme = 'auto' | 'light' | 'dark';

interface PrefsState {
  notation: Notation;
  showDegrees: boolean;
  fontSize: number;
  theme: Theme;
  /** Última tonalidad elegida en cada canción (solo en este dispositivo). */
  lastKeys: Record<string, Key>;
  set: (patch: Partial<Omit<PrefsState, 'set' | 'setLastKey'>>) => void;
  setLastKey: (songId: string, key: Key) => void;
}

export const FONT_MIN = 14;
export const FONT_MAX = 30;

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      notation: 'american',
      showDegrees: false,
      fontSize: 18,
      theme: 'auto',
      lastKeys: {},
      set: (patch) => set(patch),
      setLastKey: (songId, key) => set((s) => ({ lastKeys: { ...s.lastKeys, [songId]: key } })),
    }),
    { name: 'vxv-prefs', version: 1 },
  ),
);
