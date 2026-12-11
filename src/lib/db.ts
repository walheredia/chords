/**
 * Base de datos local del teléfono (IndexedDB).
 * Guarda repertorios, directores, canciones editadas en el celular
 * y la cola de cambios que todavía no se subieron a GitHub.
 */
import Dexie, { type EntityTable } from 'dexie';
import type { Director, Setlist } from './setlist';

/** Canción creada o editada en el celular. */
export interface SongEdit {
  id: string;
  source: string;
  /** Texto del repositorio sobre el que se editó (vacío si es una canción nueva). */
  baseSource?: string;
  updatedAt: string;
}

export type OutboxKind = 'setlist' | 'directors' | 'song';

/** Un archivo del repositorio que hay que subir. Uno por ruta. */
export interface OutboxEntry {
  path: string;
  kind: OutboxKind;
  refId: string;
  queuedAt: string;
  status: 'pending' | 'conflict';
  /** En conflicto: el texto que hay en GitHub. */
  remoteText?: string;
  error?: string;
}

export const db = new Dexie('vxv-chords') as Dexie & {
  setlists: EntityTable<Setlist, 'id'>;
  directors: EntityTable<Director, 'id'>;
  songEdits: EntityTable<SongEdit, 'id'>;
  outbox: EntityTable<OutboxEntry, 'path'>;
};

db.version(1).stores({
  setlists: 'id, date, directorId',
  directors: 'id',
});

db.version(2).stores({
  setlists: 'id, date, directorId',
  directors: 'id',
  songEdits: 'id',
  outbox: 'path, kind, status',
});

/** Pide al navegador que no borre estos datos por falta de espacio. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export interface Backup {
  app: 'vxv-chords';
  version: 1;
  exportedAt: string;
  directors: Director[];
  setlists: Setlist[];
  songEdits?: SongEdit[];
}

export async function exportBackup(): Promise<Backup> {
  return {
    app: 'vxv-chords',
    version: 1,
    exportedAt: new Date().toISOString(),
    directors: await db.directors.toArray(),
    setlists: await db.setlists.toArray(),
    songEdits: await db.songEdits.toArray(),
  };
}

/**
 * Importa un respaldo: por cada id gana la versión más nueva.
 * Devuelve los repertorios y directores que cambiaron (para subirlos a GitHub).
 */
export async function importBackup(data: unknown): Promise<{ setlists: string[]; directors: number; songs: string[] }> {
  const b = data as Partial<Backup>;
  if (b?.app !== 'vxv-chords' || !Array.isArray(b.setlists) || !Array.isArray(b.directors)) {
    throw new Error('El archivo no es un respaldo de VxV Chords.');
  }
  const changed = { setlists: [] as string[], directors: 0, songs: [] as string[] };
  await db.transaction('rw', db.setlists, db.directors, db.songEdits, async () => {
    for (const s of b.setlists!) {
      const cur = await db.setlists.get(s.id);
      if (!cur || s.updatedAt > cur.updatedAt) {
        await db.setlists.put(s);
        changed.setlists.push(s.id);
      }
    }
    for (const d of b.directors!) {
      const cur = await db.directors.get(d.id);
      if (!cur || d.updatedAt > cur.updatedAt) {
        await db.directors.put(d);
        changed.directors++;
      }
    }
    for (const e of b.songEdits ?? []) {
      const cur = await db.songEdits.get(e.id);
      if (!cur || e.updatedAt > cur.updatedAt) {
        await db.songEdits.put(e);
        changed.songs.push(e.id);
      }
    }
  });
  return changed;
}
