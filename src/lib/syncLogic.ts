/**
 * Decisiones de sincronización (funciones puras, sin red ni base de datos).
 */
import type { Director, Setlist } from './setlist';

export const REPO = { owner: 'walheredia', repo: 'chords', branch: 'main' };

export const setlistPath = (id: string) => `data/setlists/${id}.json`;
export const songPath = (id: string) => `songs/${id}.cho`;
export const DIRECTORS_PATH = 'data/directors.json';

export const toJson = (value: unknown) => JSON.stringify(value, null, 2) + '\n';

// ---------- Texto ↔ base64 (UTF-8) para la API de GitHub ----------

export function encodeBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export function decodeBase64(b64: string): string {
  const binary = atob(b64.replace(/\s/g, ''));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

// ---------- Decisiones ----------

export type SetlistAction = 'push' | 'pull' | 'delete' | 'skip';

/** Qué hacer con un repertorio local frente al que hay en GitHub. */
export function decideSetlist(local: Setlist, remote: Setlist | null): SetlistAction {
  if (local.deleted) return remote ? 'delete' : 'skip';
  if (!remote) return 'push';
  if (remote.updatedAt > local.updatedAt) return 'pull'; // se editó en la compu después
  if (toJson(remote) === toJson(local)) return 'skip';
  return 'push';
}

export type PullAction = 'take' | 'keep';

/**
 * Al traer de GitHub un repertorio hecho en otro dispositivo:
 * se toma si no hay copia local, o si la de GitHub es más nueva y no hay cambios locales sin subir.
 */
export function decidePull(local: Setlist | undefined, remote: Setlist, hasPendingLocal: boolean): PullAction {
  if (hasPendingLocal) return 'keep';
  if (!local) return 'take';
  return remote.updatedAt > local.updatedAt ? 'take' : 'keep';
}

export type SongAction = 'push' | 'conflict' | 'skip';

/**
 * Qué hacer con una canción editada en el celular.
 * Hay conflicto si en GitHub cambió desde que se empezó a editar (y no es igual a lo editado).
 */
export function decideSong(edit: { source: string; baseSource?: string }, remoteText: string | null): SongAction {
  if (remoteText === edit.source) return 'skip';
  if (remoteText === null) return 'push';
  if (edit.baseSource === undefined) return 'conflict'; // canción "nueva" pero ya existe en GitHub
  if (remoteText !== edit.baseSource) return 'conflict';
  return 'push';
}

/** Une directores del repositorio y del teléfono (gana el más nuevo), manteniendo los borrados. */
export function mergeDirectors(remote: Director[], local: Director[]): Director[] {
  const map = new Map<string, Director>();
  for (const d of [...remote, ...local]) {
    const prev = map.get(d.id);
    if (!prev || d.updatedAt >= prev.updatedAt) map.set(d.id, d);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
}

/** Nombre de archivo para una canción nueva a partir del título. */
export function slugify(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
