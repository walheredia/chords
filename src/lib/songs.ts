/**
 * Canciones: las de songs/*.cho (incluidas al armar la app) más las creadas
 * o editadas en el celular (IndexedDB), que tienen prioridad.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo } from 'react';
import { parseChordPro, songPlainText, type ParseResult, type Song } from './chordpro';
import { db, type SongEdit } from './db';

const files = import.meta.glob('/songs/*.cho', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;

const idFromPath = (path: string) => path.split('/').pop()!.replace(/\.cho$/, '');

/** Canciones tal como están en el repositorio (en esta versión de la app). */
export const bundled: ParseResult[] = Object.entries(files).map(([path, source]) => parseChordPro(source, idFromPath(path)));
const bundledById = new Map(bundled.map((p) => [p.song.id, p.song]));
export const getBundledSong = (id: string) => bundledById.get(id);

/** Quita acentos y pasa a minúsculas para buscar. */
export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export interface Catalog {
  songs: Song[];
  getSong: (id: string) => Song | undefined;
  search: (query: string) => Song[];
  /** Ids de canciones con cambios hechos en el celular. */
  edited: Set<string>;
  /** false mientras se leen las ediciones guardadas en el teléfono. */
  ready: boolean;
}

export function buildCatalog(base: Song[], edits: SongEdit[], ready = true): Catalog {
  const map = new Map(base.map((s) => [s.id, s]));
  const edited = new Set<string>();
  for (const e of edits) {
    if (map.get(e.id)?.source === e.source) continue;
    map.set(e.id, parseChordPro(e.source, e.id).song);
    edited.add(e.id);
  }
  const songs = [...map.values()].sort((a, b) => a.title.localeCompare(b.title, 'es', { sensitivity: 'base' }));
  const index = new Map(
    songs.map((s) => [s.id, normalize(`${s.title} ${s.original ?? ''} ${s.artist ?? ''} ${songPlainText(s)}`)]),
  );
  return {
    songs,
    edited,
    ready,
    getSong: (id) => map.get(id),
    search: (query) => {
      const words = normalize(query.trim()).split(/\s+/).filter(Boolean);
      if (!words.length) return songs;
      return songs.filter((s) => words.every((w) => index.get(s.id)!.includes(w)));
    },
  };
}

const bundledSongs = bundled.map((p) => p.song);
const bundledCatalog = buildCatalog(bundledSongs, [], false);

/** Catálogo completo, se actualiza solo cuando se edita una canción en el celular. */
export function useCatalog(): Catalog {
  const edits = useLiveQuery(() => db.songEdits.toArray(), []);
  const catalog = useMemo(() => (edits ? buildCatalog(bundledSongs, edits) : bundledCatalog), [edits]);

  // Limpieza: si la versión publicada ya es igual a la editada, la copia local sobra.
  useEffect(() => {
    if (!edits) return;
    const stale = edits.filter((e) => getBundledSong(e.id)?.source === e.source).map((e) => e.id);
    if (!stale.length) return;
    void (async () => {
      const pending = new Set((await db.outbox.toArray()).map((o) => o.refId));
      await db.songEdits.bulkDelete(stale.filter((id) => !pending.has(id)));
    })();
  }, [edits]);

  return catalog;
}
