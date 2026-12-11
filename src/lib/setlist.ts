/**
 * Repertorios, directores e historial de tonalidades.
 * Funciones puras (sin base de datos), para poder probarlas.
 */
import type { Song } from './chordpro';
import type { Key } from './transpose';

export interface Director {
  id: string;
  name: string;
  updatedAt: string;
  deleted?: boolean;
}

export interface SetlistItem {
  /** Id único del ítem (una canción puede repetirse en un repertorio). */
  uid: string;
  songId: string;
  key: Key;
  notes?: string;
  addedLive?: boolean;
  /** Traste del capo (0 o vacío = sin capo). */
  capo?: number;
}

export interface Setlist {
  id: string;
  date: string; // AAAA-MM-DD
  /** Opcional: "Reunión de la mañana", "Vigilia"... */
  title?: string;
  directorId?: string;
  items: SetlistItem[];
  updatedAt: string;
  deleted?: boolean;
}

export interface KeyHistoryEntry {
  songId: string;
  directorId: string;
  key: Key;
  date: string;
  setlistId: string;
}

export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
export const now = () => new Date().toISOString();

// ---------- Fechas ----------

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** Fecha local en AAAA-MM-DD (sin pasar por UTC). */
export function isoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const parseIso = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** "Domingo 13 de diciembre" */
export function formatLongDate(date: string): string {
  const d = parseIso(date);
  const w = WEEKDAYS[d.getDay()];
  return `${w[0].toUpperCase()}${w.slice(1)} ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

/** "13/12/2026" */
export function formatShortDate(date: string): string {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

/** El próximo domingo (hoy, si hoy es domingo). */
export function nextSunday(from = new Date()): string {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  return isoDate(d);
}

// ---------- Operaciones sobre un repertorio (devuelven uno nuevo) ----------

const touch = (s: Setlist, items: SetlistItem[]): Setlist => ({ ...s, items, updatedAt: now() });

export function addItem(s: Setlist, item: Omit<SetlistItem, 'uid'>, afterIndex?: number): Setlist {
  const items = [...s.items];
  const at = afterIndex === undefined ? items.length : afterIndex + 1;
  items.splice(at, 0, { ...item, uid: uid() });
  return touch(s, items);
}

export function removeItem(s: Setlist, index: number): Setlist {
  return touch(
    s,
    s.items.filter((_, i) => i !== index),
  );
}

export function insertItemAt(s: Setlist, item: SetlistItem, index: number): Setlist {
  const items = [...s.items];
  items.splice(Math.min(index, items.length), 0, item);
  return touch(s, items);
}

export function moveItem(s: Setlist, from: number, to: number): Setlist {
  if (to < 0 || to >= s.items.length || from === to) return s;
  const items = [...s.items];
  const [it] = items.splice(from, 1);
  items.splice(to, 0, it);
  return touch(s, items);
}

export function updateItem(s: Setlist, index: number, patch: Partial<Omit<SetlistItem, 'uid'>>): Setlist {
  return touch(
    s,
    s.items.map((it, i) => (i === index ? { ...it, ...patch } : it)),
  );
}

// ---------- Compartir ----------

/** Texto del repertorio para mandar por WhatsApp. */
export function setlistShareText(
  s: Setlist,
  opts: { director?: string; title: (songId: string) => string; key: (k: SetlistItem['key']) => string },
): string {
  const head = [formatLongDate(s.date), s.title, opts.director].filter(Boolean).join(' · ');
  const lines = s.items.map((it, i) => {
    const capo = it.capo ? ` (capo ${it.capo})` : '';
    const notes = it.notes ? ` — ${it.notes}` : '';
    return `${i + 1}. ${opts.title(it.songId)} · ${opts.key(it.key)}${capo}${notes}`;
  });
  return [head, '', ...lines].join('\n');
}

// ---------- Historial ----------

/** Todas las veces que cada director hizo cada canción, de la más reciente a la más vieja. */
export function keyHistory(setlists: Setlist[]): KeyHistoryEntry[] {
  const entries: KeyHistoryEntry[] = [];
  for (const s of setlists) {
    if (s.deleted || !s.directorId) continue;
    for (const it of s.items) {
      entries.push({ songId: it.songId, directorId: s.directorId, key: it.key, date: s.date, setlistId: s.id });
    }
  }
  return entries.sort((a, b) => b.date.localeCompare(a.date));
}

/** La última vez que un director hizo una canción, sin contar el repertorio actual ni fechas posteriores. */
export function lastTimeFor(
  history: KeyHistoryEntry[],
  songId: string,
  directorId: string | undefined,
  current?: { id: string; date: string },
): KeyHistoryEntry | undefined {
  if (!directorId) return undefined;
  return history.find(
    (h) =>
      h.songId === songId &&
      h.directorId === directorId &&
      (!current || (h.setlistId !== current.id && h.date <= current.date)),
  );
}

/** Última tonalidad de cada director para una canción. */
export function lastKeysByDirector(history: KeyHistoryEntry[], songId: string): KeyHistoryEntry[] {
  const seen = new Set<string>();
  return history.filter((h) => {
    if (h.songId !== songId || seen.has(h.directorId)) return false;
    seen.add(h.directorId);
    return true;
  });
}

/** Tonalidad sugerida al agregar una canción: la última del director; si no, la habitual. */
export function suggestKey(
  song: Pick<Song, 'id' | 'keys'>,
  history: KeyHistoryEntry[],
  directorId: string | undefined,
  current?: { id: string; date: string },
): { key: Key; from?: KeyHistoryEntry } {
  const last = lastTimeFor(history, song.id, directorId, current);
  if (last) return { key: last.key, from: last };
  return { key: song.keys[0] ?? 'C' };
}

// ---------- Mezcla de datos del repositorio y del teléfono ----------

/** Une dos listas por id; gana la versión con updatedAt más nuevo. Quita las borradas. */
export function mergeById<T extends { id: string; updatedAt: string; deleted?: boolean }>(base: T[], local: T[]): T[] {
  const map = new Map<string, T>();
  for (const x of [...base, ...local]) {
    const prev = map.get(x.id);
    if (!prev || x.updatedAt >= prev.updatedAt) map.set(x.id, x);
  }
  return [...map.values()].filter((x) => !x.deleted);
}

export function sortSetlists(list: Setlist[], today = isoDate(new Date())): { upcoming: Setlist[]; past: Setlist[] } {
  const upcoming = list.filter((s) => s.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const past = list.filter((s) => s.date < today).sort((a, b) => b.date.localeCompare(a.date));
  return { upcoming, past };
}
