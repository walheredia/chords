import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import CapoSelect from '../components/CapoSelect';
import KeyPicker from '../components/KeyPicker';
import SongBody from '../components/SongBody';
import { useDirectors, useHistory } from '../lib/library';
import { formatShortDate, lastKeysByDirector } from '../lib/setlist';
import { useCatalog } from '../lib/songs';
import { capoShape, CAPO_MAX, keyName, normalizeKey, transposeKey, type Key } from '../lib/transpose';
import { FONT_MAX, FONT_MIN, usePrefs } from '../store/prefs';

export default function SongScreen() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const { notation, showDegrees, fontSize, lastKeys, set, setLastKey } = usePrefs();
  const { getSong, edited, ready } = useCatalog();
  const song = getSong(id);
  const history = useHistory();
  const directors = useDirectors();

  if (!song) return ready ? <Navigate to="/" replace /> : null;

  const songKey: Key = normalizeKey(params.get('key') ?? '') ?? lastKeys[song.id] ?? song.keys[0] ?? 'C';

  const capo = Math.min(CAPO_MAX, Math.max(0, Number(params.get('capo')) || 0));
  const shapeKey = capoShape(songKey, capo);

  const updateParams = (key: Key, newCapo: number) =>
    setParams(newCapo ? { key, capo: String(newCapo) } : { key }, { replace: true });

  const changeKey = (key: Key) => {
    setLastKey(song.id, key);
    updateParams(key, capo);
  };

  return (
    <div className="screen song-screen">
      <header className="song-header">
        <div className="title-row">
          <Link to="/" className="back">
            ‹ Canciones
          </Link>
          <span className="header-actions">
            <Link
              to={`/imprimir/cancion/${song.id}?key=${encodeURIComponent(songKey)}${capo ? `&capo=${capo}` : ''}`}
              className="link-button"
            >
              PDF
            </Link>
            <Link to={`/editar/${song.id}`} className="link-button">
              Editar
            </Link>
          </span>
        </div>
        <h1>
          {song.title}
          {edited.has(song.id) && <span className="badge">editada en el iPhone</span>}
        </h1>
        <p className="song-meta">
          {[song.original, song.artist, song.tempo && `♩= ${song.tempo}`, song.time].filter(Boolean).join(' · ')}
        </p>
      </header>

      <div className="controls">
        <KeyPicker value={songKey} usual={song.keys} notation={notation} onChange={changeKey} />
        <div className="control-row">
          <div className="stepper" aria-label="Subir o bajar medio tono">
            <button onClick={() => changeKey(transposeKey(songKey, -1))} aria-label="Bajar medio tono">
              −½
            </button>
            <span className="current-key">{keyName(songKey, notation)}</span>
            <button onClick={() => changeKey(transposeKey(songKey, 1))} aria-label="Subir medio tono">
              +½
            </button>
          </div>
          <button
            className={`toggle${showDegrees ? ' on' : ''}`}
            aria-pressed={showDegrees}
            onClick={() => set({ showDegrees: !showDegrees })}
          >
            Grados
          </button>
          <CapoSelect value={capo} onChange={(c) => updateParams(songKey, c)} />
          <div className="stepper" aria-label="Tamaño de letra">
            <button onClick={() => set({ fontSize: Math.max(FONT_MIN, fontSize - 2) })} aria-label="Letra más chica">
              A−
            </button>
            <button onClick={() => set({ fontSize: Math.min(FONT_MAX, fontSize + 2) })} aria-label="Letra más grande">
              A+
            </button>
          </div>
        </div>
      </div>

      {(() => {
        const byDirector = lastKeysByDirector(history, song.id);
        if (byDirector.length === 0 || !directors) return null;
        const names = new Map(directors.map((d) => [d.id, d.name]));
        return (
          <div className="history-chips" aria-label="Última tonalidad por director">
            {byDirector.map((h) => (
              <button
                key={h.directorId}
                className={h.key === songKey ? 'chip on' : 'chip'}
                onClick={() => changeKey(h.key)}
                title={`Última vez: ${formatShortDate(h.date)}`}
              >
                {names.get(h.directorId) ?? 'Director'}: <strong>{keyName(h.key, notation)}</strong>
                <small>{formatShortDate(h.date)}</small>
              </button>
            ))}
          </div>
        );
      })()}

      <div style={{ fontSize }}>
        {capo > 0 && (
          <p className="capo-note">
            Suena en <strong>{keyName(songKey, notation)}</strong> · Capo {capo} · formas de{' '}
            <strong>{keyName(shapeKey, notation)}</strong>
          </p>
        )}
        <SongBody song={song} songKey={shapeKey} notation={notation} showDegrees={showDegrees} />
      </div>
    </div>
  );
}
