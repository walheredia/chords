/**
 * Consulta data.json del sitio publicado (sin caché) para traer repertorios y
 * directores nuevos y detectar si hay una versión nueva de la app.
 * Funciona sin token: sirve para dispositivos de solo consulta como la tablet.
 */
import { create } from 'zustand';
import { db } from './db';
import { now, type Director, type Setlist } from './setlist';
import { DIRECTORS_PATH, decidePull, mergeDirectors, setlistPath } from './syncLogic';

interface SiteData {
  build: string;
  setlists: Setlist[];
  directors: Director[];
}

export const useNewVersion = create<{ build?: string }>(() => ({}));

const SEEN_KEY = 'vxv-site-setlists';

const loadSeen = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
  } catch {
    return [];
  }
};

const saveSeen = (ids: string[]) => {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
  } catch {
    // sin almacenamiento disponible
  }
};

export async function refreshFromSite(): Promise<void> {
  let data: SiteData;
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    data = await res.json();
  } catch {
    return; // sin conexión
  }

  const pending = new Set((await db.outbox.toArray()).map((o) => o.path));

  for (const remote of data.setlists) {
    const local = await db.setlists.get(remote.id);
    if (decidePull(local, remote, pending.has(setlistPath(remote.id))) === 'take') await db.setlists.put(remote);
  }

  // Repertorios que estaban publicados y ya no: se eliminaron desde otro dispositivo.
  const nowIds = data.setlists.map((s) => s.id);
  const current = new Set(nowIds);
  for (const id of loadSeen()) {
    if (current.has(id) || pending.has(setlistPath(id))) continue;
    const local = await db.setlists.get(id);
    if (local && !local.deleted) await db.setlists.put({ ...local, deleted: true, updatedAt: now() });
  }
  saveSeen(nowIds);

  if (!pending.has(DIRECTORS_PATH) && data.directors.length) {
    await db.directors.bulkPut(mergeDirectors(data.directors, await db.directors.toArray()));
  }

  if (data.build && data.build !== __BUILD_ID__) {
    const reg = await navigator.serviceWorker?.getRegistration?.().catch(() => undefined);
    if (reg && navigator.serviceWorker.controller) {
      void reg.update(); // el aviso lo muestra el service worker
    } else {
      useNewVersion.setState({ build: data.build });
    }
  }
}

/** Recarga la app salteando la caché del navegador. */
export function reloadToBuild(build: string) {
  const url = `${location.pathname}?v=${encodeURIComponent(build)}${location.hash}`;
  location.replace(url);
}

let started = false;

export function startSiteRefresh() {
  if (started) return;
  started = true;
  const kick = () => void refreshFromSite();
  window.addEventListener('online', kick);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && kick());
  setInterval(kick, 5 * 60 * 1000);
  kick();
}
