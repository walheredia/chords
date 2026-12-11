import { songs } from '../lib/songs';
import { FONT_MAX, FONT_MIN, usePrefs, type Theme } from '../store/prefs';

export default function SettingsScreen() {
  const { notation, showDegrees, fontSize, theme, set } = usePrefs();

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
