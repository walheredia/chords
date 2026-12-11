import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import KeyPicker from '../components/KeyPicker';
import SongBody from '../components/SongBody';
import { getSong } from '../lib/songs';
import { keyName, normalizeKey, transposeKey, type Key } from '../lib/transpose';
import { FONT_MAX, FONT_MIN, usePrefs } from '../store/prefs';

export default function SongScreen() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const { notation, showDegrees, fontSize, lastKeys, set, setLastKey } = usePrefs();
  const song = getSong(id);

  if (!song) return <Navigate to="/" replace />;

  const songKey: Key = normalizeKey(params.get('key') ?? '') ?? lastKeys[song.id] ?? song.keys[0] ?? 'C';

  const changeKey = (key: Key) => {
    setLastKey(song.id, key);
    setParams({ key }, { replace: true });
  };

  return (
    <div className="screen song-screen">
      <header className="song-header">
        <Link to="/" className="back">
          ‹ Canciones
        </Link>
        <h1>{song.title}</h1>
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

      <div style={{ fontSize }}>
        <SongBody song={song} songKey={songKey} notation={notation} showDegrees={showDegrees} />
      </div>
    </div>
  );
}
