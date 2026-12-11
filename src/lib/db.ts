/**
 * Base de datos local del teléfono (IndexedDB).
 * Guarda los repertorios y directores creados o editados en este dispositivo.
 */
import Dexie, { type EntityTable } from 'dexie';
import type { Director, Setlist } from './setlist';

export const db = new Dexie('vxv-chords') as Dexie & {
  setlists: EntityTable<Setlist, 'id'>;
  directors: EntityTable<Director, 'id'>;
};

db.version(1).stores({
  setlists: 'id, date, directorId',
  directors: 'id',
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
}

export async function exportBackup(): Promise<Backup> {
  return {
    app: 'vxv-chords',
    version: 1,
    exportedAt: new Date().toISOString(),
    directors: await db.directors.toArray(),
    setlists: await db.setlists.toArray(),
  };
}

/** Importa un respaldo: por cada id gana la versión más nueva. Devuelve cuántos registros cambió. */
export async function importBackup(data: unknown): Promise<number> {
  const b = data as Partial<Backup>;
  if (b?.app !== 'vxv-chords' || !Array.isArray(b.setlists) || !Array.isArray(b.directors)) {
    throw new Error('El archivo no es un respaldo de VxV Chords.');
  }
  let changed = 0;
  await db.transaction('rw', db.setlists, db.directors, async () => {
    for (const s of b.setlists!) {
      const cur = await db.setlists.get(s.id);
      if (!cur || s.updatedAt > cur.updatedAt) {
        await db.setlists.put(s);
        changed++;
      }
    }
    for (const d of b.directors!) {
      const cur = await db.directors.get(d.id);
      if (!cur || d.updatedAt > cur.updatedAt) {
        await db.directors.put(d);
        changed++;
      }
    }
  });
  return changed;
}
