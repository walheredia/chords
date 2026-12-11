import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Key, Notation } from '../lib/transpose';

export type Theme = 'auto' | 'light' | 'dark';

interface PrefsState {
  notation: Notation;
  showDegrees: boolean;
  fontSize: number;
  /** Tamaño de letra del modo En vivo (aparte del de la vista de canción). */
  liveFontSize: number;
  /** En vivo: ajustar la letra para que la canción entre entera en la pantalla. */
  liveFit: boolean;
  /**
   * Tamaño de letra en vivo por canción de cada repertorio (solo en este dispositivo).
   * Clave: "repertorio:ítem". Valor: tamaño en px, o 'fit' para Ajustar. Sin valor = Ajustar.
   */
  liveSizes: Record<string, number | 'fit'>;
  setLiveSize: (key: string, value: number | 'fit') => void;
  theme: Theme;
  /** Última tonalidad elegida en cada canción (solo en este dispositivo). */
  lastKeys: Record<string, Key>;
  set: (patch: Partial<Omit<PrefsState, 'set' | 'setLastKey' | 'setLiveSize'>>) => void;
  setLastKey: (songId: string, key: Key) => void;
}

export const FONT_MIN = 10;
export const FONT_MAX = 40;

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      notation: 'american',
      showDegrees: false,
      fontSize: 18,
      liveFontSize: 20,
      liveFit: false,
      liveSizes: {},
      theme: 'auto',
      lastKeys: {},
      set: (patch) => set(patch),
      setLastKey: (songId, key) => set((s) => ({ lastKeys: { ...s.lastKeys, [songId]: key } })),
      setLiveSize: (key, value) => set((s) => ({ liveSizes: { ...s.liveSizes, [key]: value } })),
    }),
    { name: 'vxv-prefs', version: 1 },
  ),
);
