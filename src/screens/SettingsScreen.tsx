import { useRef, useState } from 'react';
import { exportBackup, importBackup } from '../lib/db';
import { useSetlists } from '../lib/library';
import { isoDate } from '../lib/setlist';
import { songs } from '../lib/songs';
import { FONT_MAX, FONT_MIN, usePrefs, type Theme } from '../store/prefs';

export default function SettingsScreen() {
  const { notation, showDegrees, fontSize, theme, set } = usePrefs();
  const setlists = useSetlists();
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');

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
      setMessage(changed ? `Respaldo importado: ${changed} cambios.` : 'El respaldo no tenía nada nuevo.');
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
        <h2>Respaldo</h2>
        <p className="muted">
          Los repertorios y directores se guardan en este iPhone ({setlists?.length ?? 0}{' '}
          {setlists?.length === 1 ? 'repertorio' : 'repertorios'}). Exportá un respaldo de vez en cuando y guardalo en
          Archivos o iCloud Drive.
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
