import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { db, exportBackup, importBackup } from '../lib/db';
import { getToken, setToken, testConnection } from '../lib/github';
import { useSetlists } from '../lib/library';
import { errorMessage, queueDirectors, queueEverything, queueSetlist, queueSong, resolveSongConflict, runSync, useSyncState } from '../lib/sync';
import { isoDate } from '../lib/setlist';
import { useCatalog } from '../lib/songs';
import { FONT_MAX, FONT_MIN, usePrefs, type Theme } from '../store/prefs';

export default function SettingsScreen() {
  const { notation, showDegrees, fontSize, theme, set } = usePrefs();
  const setlists = useSetlists();
  const { songs, getSong } = useCatalog();
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const [token, setTokenInput] = useState(getToken());
  const [hasToken, setHasToken] = useState(!!getToken());
  const [ghMessage, setGhMessage] = useState('');
  const sync = useSyncState();
  const outbox = useLiveQuery(() => db.outbox.toArray(), []) ?? [];
  const pending = outbox.filter((o) => o.status === 'pending');
  const conflicts = outbox.filter((o) => o.status === 'conflict');

  const saveToken = async () => {
    setToken(token);
    setHasToken(!!token.trim());
    if (!token.trim()) {
      setGhMessage('Token borrado de este iPhone.');
      return;
    }
    setGhMessage('Probando conexión…');
    try {
      const repo = await testConnection();
      setGhMessage(`Conectado a ${repo}. Subiendo lo guardado en el iPhone…`);
      await queueEverything();
      await runSync();
      setGhMessage(`Conectado a ${repo}.`);
    } catch (e) {
      setGhMessage(errorMessage(e));
    }
  };

  const doExport = async () => {
    const data = await exportBackup();
    const name = `vxv-chords-respaldo-${isoDate(new Date())}.json`;
    const file = new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' });
    try {
      // En el iPhone abre el menú Compartir (Guardar en Archivos, AirDrop, WhatsApp...).
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Respaldo VxV Chords' });
        setMessage('Respaldo exportado.');
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    const url = URL.createObjectURL(file);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    URL.revokeObjectURL(url);
    setMessage('Respaldo descargado.');
  };

  const doImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const changed = await importBackup(JSON.parse(await file.text()));
      for (const id of changed.setlists) await queueSetlist(id);
      if (changed.directors) await queueDirectors();
      for (const id of changed.songs) await queueSong(id);
      const total = changed.setlists.length + changed.directors + changed.songs.length;
      setMessage(total ? `Respaldo importado: ${total} cambios.` : 'El respaldo no tenía nada nuevo.');
    } catch (e) {
      setMessage((e as Error).message || 'No se pudo leer el archivo.');
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>Ajustes</h1>
      </header>

      <section className="settings-group">
        <h2>Cifrado</h2>
        <div className="segmented">
          <button className={notation === 'american' ? 'on' : ''} onClick={() => set({ notation: 'american' })}>
            Americano (C, Am)
          </button>
          <button className={notation === 'latin' ? 'on' : ''} onClick={() => set({ notation: 'latin' })}>
            Latino (Do, Lam)
          </button>
        </div>

        <label className="switch-row">
          <span>Mostrar grados junto a los acordes</span>
          <input type="checkbox" checked={showDegrees} onChange={(e) => set({ showDegrees: e.target.checked })} />
        </label>
      </section>

      <section className="settings-group">
        <h2>Lectura</h2>
        <label className="range-row">
          <span>Tamaño de letra: {fontSize} px</span>
          <input
            type="range"
            min={FONT_MIN}
            max={FONT_MAX}
            step={1}
            value={fontSize}
            onChange={(e) => set({ fontSize: Number(e.target.value) })}
          />
        </label>
        <div className="segmented">
          {(
            [
              ['auto', 'Automático'],
              ['light', 'Claro'],
              ['dark', 'Oscuro'],
            ] as [Theme, string][]
          ).map(([value, text]) => (
            <button key={value} className={theme === value ? 'on' : ''} onClick={() => set({ theme: value })}>
              {text}
            </button>
          ))}
        </div>
      </section>

      <section className="settings-group">
        <h2>GitHub</h2>
        {hasToken ? (
          <div className="sync-status">
            {conflicts.length > 0 ? (
              <strong className="danger">
                {conflicts.length} {conflicts.length === 1 ? 'conflicto' : 'conflictos'} para resolver
              </strong>
            ) : sync.running ? (
              <strong>Sincronizando…</strong>
            ) : pending.length > 0 ? (
              <strong>
                {pending.length} {pending.length === 1 ? 'cambio pendiente' : 'cambios pendientes'}
              </strong>
            ) : (
              <strong className="ok">Todo subido a GitHub</strong>
            )}
            {sync.lastError && <span className="danger">{sync.lastError}</span>}
            {sync.lastSync && !sync.lastError && (
              <span className="muted">Última vez: {new Date(sync.lastSync).toLocaleTimeString('es-AR')}</span>
            )}
            <button className="secondary-button" onClick={() => void runSync()} disabled={sync.running}>
              Sincronizar ahora
            </button>
          </div>
        ) : (
          <p className="muted">
            Cargá un token para que lo que guardás en el iPhone (repertorios, directores y canciones) se suba solo al
            repositorio.
          </p>
        )}

        {conflicts.map((c) => (
          <div key={c.path} className="conflict">
            <p>
              <strong>{getSong(c.refId)?.title ?? c.refId}</strong> cambió en GitHub mientras la editabas en el iPhone.
            </p>
            <div className="button-row">
              <button className="secondary-button" onClick={() => void resolveSongConflict(c, 'mine')}>
                Usar la del iPhone
              </button>
              <button className="secondary-button" onClick={() => void resolveSongConflict(c, 'theirs')}>
                Usar la de GitHub
              </button>
            </div>
          </div>
        ))}

        <details className="token-box" open={!hasToken}>
          <summary>{hasToken ? 'Cambiar token' : 'Configurar token'}</summary>
          <ol className="muted">
            <li>En github.com (cuenta walheredia): Settings → Developer settings → Fine-grained tokens.</li>
            <li>Repositorio: solo “chords”. Permiso: Contents → Read and write.</li>
            <li>Copiá el token y pegalo acá.</li>
          </ol>
          <div className="inline-form">
            <input
              className="text-input"
              type="password"
              placeholder="github_pat_…"
              value={token}
              onChange={(e) => setTokenInput(e.target.value)}
              autoComplete="off"
            />
            <button className="primary-button small" onClick={saveToken}>
              Guardar
            </button>
          </div>
        </details>
        {ghMessage && <p className="notice">{ghMessage}</p>}
      </section>

      <section className="settings-group">
        <h2>Respaldo</h2>
        <p className="muted">
          {setlists?.length ?? 0} {setlists?.length === 1 ? 'repertorio' : 'repertorios'} en este iPhone. Con GitHub
          configurado ya quedan respaldados en el repositorio; el archivo de respaldo es un extra opcional.
        </p>
        <div className="button-row">
          <button className="secondary-button" onClick={doExport}>
            Exportar respaldo
          </button>
          <button className="secondary-button" onClick={() => fileInput.current?.click()}>
            Importar respaldo
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => doImport(e.target.files?.[0])}
          />
        </div>
        {message && <p className="notice">{message}</p>}
      </section>

      <section className="settings-group about">
        <h2>Acerca de</h2>
        <p>
          VxV Chords · {songs.length} {songs.length === 1 ? 'canción' : 'canciones'}
        </p>
        <p className="muted">Versión {__APP_VERSION__} · {__BUILD_DATE__}</p>
      </section>
    </div>
  );
}
