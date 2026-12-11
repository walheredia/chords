/**
 * Repertorios y directores guardados en el teléfono (IndexedDB), como hooks de React.
 * Los del repositorio llegan por data.json (siteData.ts) y por la sincronización con GitHub (sync.ts);
 * no van dentro de la app, así un cambio de repertorio no genera una versión nueva.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db, requestPersistence } from './db';
import { keyHistory, mergeById, now, uid, type Director, type Setlist } from './setlist';
import { queueDirectors, queueSetlist } from './sync';

export function useDirectors(): Director[] | undefined {
  const local = useLiveQuery(() => db.directors.toArray(), []);
  return useMemo(
    () =>
      local &&
      mergeById([], local).sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })),
    [local],
  );
}

export function useSetlists(): Setlist[] | undefined {
  const local = useLiveQuery(() => db.setlists.toArray(), []);
  return useMemo(() => local && mergeById([], local), [local]);
}

export function useSetlist(id: string): Setlist | undefined | null {
  const all = useSetlists();
  if (!all) return undefined; // cargando
  return all.find((s) => s.id === id) ?? null;
}

export function useHistory() {
  const setlists = useSetlists();
  return useMemo(() => (setlists ? keyHistory(setlists) : []), [setlists]);
}

export async function saveSetlist(s: Setlist): Promise<void> {
  await db.setlists.put(s);
  void requestPersistence();
  void queueSetlist(s.id);
}

export async function deleteSetlist(s: Setlist): Promise<void> {
  // Se guarda como borrado (y no se elimina) para que un repertorio del repositorio no reaparezca.
  await db.setlists.put({ ...s, deleted: true, updatedAt: now() });
  void queueSetlist(s.id);
}

export async function createDirector(name: string): Promise<Director> {
  const d: Director = { id: uid(), name: name.trim(), updatedAt: now() };
  await db.directors.put(d);
  void queueDirectors();
  return d;
}

export async function saveDirector(d: Director): Promise<void> {
  await db.directors.put({ ...d, updatedAt: now() });
  void queueDirectors();
}
