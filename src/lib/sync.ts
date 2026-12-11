/**
 * Cola de cambios y sincronización con GitHub.
 *
 * Cada vez que se guarda algo en el celular, se anota en la cola (outbox) el archivo
 * del repositorio que hay que actualizar. Cuando hay conexión y token, se suben uno por uno.
 */
import { create } from 'zustand';
import { db, type OutboxEntry, type OutboxKind } from './db';
import { GitHubError, deleteFile, getFile, getToken, listDir, putFile } from './github';
import { formatLongDate, now, type Director, type Setlist } from './setlist';
import {
  DIRECTORS_PATH,
  decidePull,
  decideSetlist,
  decideSong,
  mergeDirectors,
  setlistPath,
  songPath,
  toJson,
} from './syncLogic';

interface SyncState {
  running: boolean;
  lastSync?: string;
  lastError?: string;
}

export const useSyncState = create<SyncState>(() => ({ running: false }));

// ---------- Encolar ----------

async function enqueue(kind: OutboxKind, refId: string, path: string) {
  await db.outbox.put({ path, kind, refId, queuedAt: now(), status: 'pending' });
  scheduleSync();
}

export const queueSetlist = (id: string) => enqueue('setlist', id, setlistPath(id));
export const queueDirectors = () => enqueue('directors', 'all', DIRECTORS_PATH);
export const queueSong = (id: string) => enqueue('song', id, songPath(id));

/** Encola todo lo local (por ejemplo, al cargar el token por primera vez). */
export async function queueEverything() {
  for (const s of await db.setlists.toArray()) await queueSetlist(s.id);
  if ((await db.directors.count()) > 0) await queueDirectors();
  for (const e of await db.songEdits.toArray()) if (e.source !== e.baseSource) await queueSong(e.id);
}

// ---------- Ejecutar ----------

let timer: number | undefined;
let running: Promise<void> | null = null;

/** Espera unos segundos tras el último cambio para subir todo junto en menos commits. */
export function scheduleSync(delay = 8000) {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void runSync(), delay);
}

export function runSync(): Promise<void> {
  if (running) return running;
  if (!getToken() || !navigator.onLine) return Promise.resolve();
  running = (async () => {
    useSyncState.setState({ running: true });
    try {
      const entries = await db.outbox.where('status').equals('pending').sortBy('queuedAt');
      for (const entry of entries) await processEntry(entry);
      await pullRemote();
      useSyncState.setState({ lastSync: now(), lastError: undefined });
    } catch (e) {
      useSyncState.setState({ lastError: e instanceof Error ? e.message : String(e) });
    } finally {
      useSyncState.setState({ running: false });
      running = null;
    }
  })();
  return running;
}

/** Saca la entrada de la cola solo si nadie la volvió a encolar mientras se subía. */
async function done(entry: OutboxEntry) {
  const cur = await db.outbox.get(entry.path);
  if (cur && cur.queuedAt === entry.queuedAt) await db.outbox.delete(entry.path);
}

async function processEntry(entry: OutboxEntry) {
  try {
    if (entry.kind === 'setlist') await syncSetlist(entry);
    else if (entry.kind === 'directors') await syncDirectors(entry);
    else await syncSong(entry);
  } catch (e) {
    // Un 409 (el archivo cambió justo) se reintenta en la próxima vuelta.
    if (e instanceof GitHubError && e.status === 409) {
      scheduleSync(3000);
      return;
    }
    throw e;
  }
}

async function syncSetlist(entry: OutboxEntry) {
  const local = await db.setlists.get(entry.refId);
  if (!local) return done(entry);
  const remoteFile = await getFile(entry.path);
  const remote = remoteFile ? (JSON.parse(remoteFile.text) as Setlist) : null;
  const label = formatLongDate(local.date);
  switch (decideSetlist(local, remote)) {
    case 'push':
      await putFile(entry.path, toJson(local), `Repertorio ${label} (desde el iPhone)`, remoteFile?.sha);
      break;
    case 'delete':
      await deleteFile(entry.path, `Elimina repertorio ${label} (desde el iPhone)`, remoteFile!.sha);
      break;
    case 'pull':
      await db.setlists.put(remote!);
      break;
  }
  await done(entry);
}

async function syncDirectors(entry: OutboxEntry) {
  const local = await db.directors.toArray();
  const remoteFile = await getFile(DIRECTORS_PATH);
  const remote = remoteFile ? (JSON.parse(remoteFile.text) as Director[]) : [];
  const merged = mergeDirectors(remote, local);
  const text = toJson(merged);
  if (!remoteFile || remoteFile.text !== text) {
    await putFile(DIRECTORS_PATH, text, 'Directores (desde el iPhone)', remoteFile?.sha);
  }
  await db.directors.bulkPut(merged);
  await done(entry);
}

async function syncSong(entry: OutboxEntry) {
  const edit = await db.songEdits.get(entry.refId);
  if (!edit) return done(entry);
  const remoteFile = await getFile(entry.path);
  const action = decideSong(edit, remoteFile?.text ?? null);
  if (action === 'conflict') {
    await db.outbox.update(entry.path, { status: 'conflict', remoteText: remoteFile!.text });
    return;
  }
  if (action === 'push') {
    const title = /\{title:\s*(.*?)\}/.exec(edit.source)?.[1] ?? edit.id;
    await putFile(entry.path, edit.source, `Canción: ${title} (desde el iPhone)`, remoteFile?.sha);
  }
  // Ahora el repositorio tiene esta versión: es la nueva base.
  await db.songEdits.update(edit.id, { baseSource: edit.source });
  await done(entry);
}

// ---------- Traer lo que guardaron otros dispositivos ----------

const SHAS_KEY = 'vxv-remote-shas';

const loadShas = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(SHAS_KEY) ?? '{}');
  } catch {
    return {};
  }
};

const saveShas = (shas: Record<string, string>) => {
  try {
    localStorage.setItem(SHAS_KEY, JSON.stringify(shas));
  } catch {
    // sin almacenamiento disponible
  }
};

/**
 * Trae de GitHub los repertorios y directores guardados desde otros dispositivos
 * (sin esperar a que se vuelva a publicar la app).
 */
async function pullRemote() {
  const known = loadShas();
  const next: Record<string, string> = {};
  const pendingPaths = new Set((await db.outbox.toArray()).map((o) => o.path));

  const files = (await listDir('data/setlists')).filter((f) => f.type === 'file' && f.name.endsWith('.json'));
  for (const f of files) {
    next[f.path] = f.sha;
    if (known[f.path] === f.sha) continue;
    const file = await getFile(f.path);
    if (!file) continue;
    const remote = JSON.parse(file.text) as Setlist;
    const local = await db.setlists.get(remote.id);
    if (decidePull(local, remote, pendingPaths.has(f.path)) === 'take') await db.setlists.put(remote);
  }

  // Repertorios que otro dispositivo eliminó: estaban en GitHub y ya no.
  const remoteNow = new Set(files.map((f) => f.path));
  for (const path of Object.keys(known)) {
    if (!path.startsWith('data/setlists/') || remoteNow.has(path) || pendingPaths.has(path)) continue;
    const id = path.slice('data/setlists/'.length, -'.json'.length);
    const local = await db.setlists.get(id);
    if (local && !local.deleted) await db.setlists.put({ ...local, deleted: true, updatedAt: now() });
  }

  const dirFile = await getFile(DIRECTORS_PATH);
  if (dirFile && known[DIRECTORS_PATH] !== dirFile.sha && !pendingPaths.has(DIRECTORS_PATH)) {
    const remote = JSON.parse(dirFile.text) as Director[];
    const local = await db.directors.toArray();
    await db.directors.bulkPut(mergeDirectors(remote, local));
  }
  if (dirFile) next[DIRECTORS_PATH] = dirFile.sha;

  saveShas(next);
}

/** Resuelve un conflicto de canción: quedarse con la versión del celular o con la de GitHub. */
export async function resolveSongConflict(entry: OutboxEntry, keep: 'mine' | 'theirs') {
  const edit = await db.songEdits.get(entry.refId);
  if (!edit || entry.remoteText === undefined) {
    await db.outbox.delete(entry.path);
    return;
  }
  if (keep === 'mine') {
    // La versión de GitHub pasa a ser la base, así la próxima vuelta sube la del celular.
    await db.songEdits.update(edit.id, { baseSource: entry.remoteText, updatedAt: now() });
    await db.outbox.update(entry.path, { status: 'pending', remoteText: undefined, queuedAt: now() });
    scheduleSync(0);
  } else {
    await db.songEdits.put({ ...edit, source: entry.remoteText, baseSource: entry.remoteText, updatedAt: now() });
    await db.outbox.delete(entry.path);
  }
}

/** Arranca la sincronización al abrir la app, al recuperar conexión y al volver a la app. */
let autoStarted = false;

export function startAutoSync() {
  if (autoStarted) return;
  autoStarted = true;
  const kick = () => scheduleSync(500);
  window.addEventListener('online', kick);
  document.addEventListener('visibilitychange', () => {
    // Al volver a la app: traer novedades. Al salir: subir lo pendiente sin esperar.
    if (document.visibilityState === 'visible') kick();
    else void runSync();
  });
  kick();
}

export function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}
