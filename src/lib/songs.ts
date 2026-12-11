/**
 * Carga todas las canciones de songs/*.cho al armar la app.
 * Agregar una canción = agregar un archivo .cho en songs/.
 */
import { parseChordPro, songPlainText, type ParseResult, type Song } from './chordpro';

const files = import.meta.glob('/songs/*.cho', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;

const idFromPath = (path: string) => path.split('/').pop()!.replace(/\.cho$/, '');

export const parsed: ParseResult[] = Object.entries(files).map(([path, source]) => parseChordPro(source, idFromPath(path)));

export const songs: Song[] = parsed
  .map((p) => p.song)
  .sort((a, b) => a.title.localeCompare(b.title, 'es', { sensitivity: 'base' }));

const byId = new Map(songs.map((s) => [s.id, s]));
export const getSong = (id: string) => byId.get(id);

/** Quita acentos y pasa a minúsculas para buscar. */
export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

const searchIndex = new Map(songs.map((s) => [s.id, normalize(`${s.title} ${s.original ?? ''} ${s.artist ?? ''} ${songPlainText(s)}`)]));

export function searchSongs(query: string): Song[] {
  const q = normalize(query.trim());
  if (!q) return songs;
  const words = q.split(/\s+/);
  return songs.filter((s) => words.every((w) => searchIndex.get(s.id)!.includes(w)));
}
