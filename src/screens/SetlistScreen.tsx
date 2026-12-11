import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import DirectorSelect from '../components/DirectorSelect';
import SongPicker from '../components/SongPicker';
import { deleteSetlist, saveSetlist, useDirectors, useHistory, useSetlist } from '../lib/library';
import {
  addItem,
  formatLongDate,
  formatShortDate,
  lastTimeFor,
  moveItem,
  removeItem,
  setlistShareText,
  suggestKey,
  updateItem,
  type Setlist,
} from '../lib/setlist';
import { useCatalog } from '../lib/songs';
import { KEYS, keyName, type Key } from '../lib/transpose';
import { usePrefs } from '../store/prefs';

export default function SetlistScreen() {
  const { id = '' } = useParams();
  const setlist = useSetlist(id);
  const { getSong } = useCatalog();
  const directors = useDirectors();
  const history = useHistory();
  const notation = usePrefs((s) => s.notation);
  const navigate = useNavigate();
  const [picking, setPicking] = useState(false);
  const [notesOpen, setNotesOpen] = useState<string | null>(null);

  if (setlist === null) return <Navigate to="/repertorios" replace />;
  if (!setlist || !directors) return null;

  const save = (s: Setlist) => saveSetlist(s);
  const current = { id: setlist.id, date: setlist.date };

  const share = async () => {
    const text = setlistShareText(setlist, {
      director: directors.find((d) => d.id === setlist.directorId)?.name,
      title: (songId) => getSong(songId)?.title ?? songId,
      key: (k) => keyName(k, notation),
    });
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const remove = async () => {
    if (!confirm(`¿Eliminar el repertorio del ${formatLongDate(setlist.date).toLowerCase()}?`)) return;
    await deleteSetlist(setlist);
    navigate('/repertorios', { replace: true });
  };

  return (
    <div className="screen">
      <header className="song-header">
        <Link to="/repertorios" className="back">
          ‹ Repertorios
        </Link>
        <h1>{formatLongDate(setlist.date)}</h1>
      </header>

      <section className="form-grid">
        <label>
          <span>Fecha</span>
          <input
            className="text-input"
            type="date"
            value={setlist.date}
            onChange={(e) => e.target.value && save({ ...setlist, date: e.target.value, updatedAt: new Date().toISOString() })}
          />
        </label>
        <div className="director-field">
          <span>Director</span>
          <DirectorSelect
            directors={directors}
            value={setlist.directorId}
            onChange={(directorId) => save({ ...setlist, directorId, updatedAt: new Date().toISOString() })}
          />
        </div>
        <label className="wide">
          <span>Título (opcional)</span>
          <input
            className="text-input"
            placeholder="Ej.: Reunión de la mañana"
            defaultValue={setlist.title ?? ''}
            key={setlist.id}
            onBlur={(e) => {
              const title = e.target.value.trim() || undefined;
              if (title !== setlist.title) save({ ...setlist, title, updatedAt: new Date().toISOString() });
            }}
          />
        </label>
      </section>

      <ol className="setlist-items">
        {setlist.items.map((it, i) => {
          const song = getSong(it.songId);
          const last = lastTimeFor(history, it.songId, setlist.directorId, current);
          return (
            <li key={it.uid} className="setlist-item">
              <div className="item-main">
                <span className="item-number">{i + 1}</span>
                <div className="item-text">
                  <Link to={`/cancion/${it.songId}?key=${encodeURIComponent(it.key)}`} className="song-title">
                    {song?.title ?? `Canción no encontrada (${it.songId})`}
                  </Link>
                  <span className="song-meta">
                    {last
                      ? `Última vez: ${keyName(last.key, notation)} (${formatShortDate(last.date)})`
                      : setlist.directorId
                        ? 'Primera vez con este director'
                        : ''}
                    {it.capo ? <span className="badge">capo {it.capo}</span> : null}
                    {it.addedLive && <span className="badge">en vivo</span>}
                  </span>
                </div>
                <select
                  className="select key-select"
                  value={it.key}
                  aria-label="Tonalidad"
                  onChange={(e) => save(updateItem(setlist, i, { key: e.target.value as Key }))}
                >
                  {KEYS.map((k) => (
                    <option key={k} value={k}>
                      {keyName(k, notation)}
                    </option>
                  ))}
                </select>
              </div>
              {(it.notes || notesOpen === it.uid) && (
                <input
                  className="text-input notes-input"
                  placeholder="Nota (ej.: solo voces en el puente)"
                  defaultValue={it.notes ?? ''}
                  autoFocus={notesOpen === it.uid}
                  onBlur={(e) => {
                    setNotesOpen(null);
                    const notes = e.target.value.trim() || undefined;
                    if (notes !== it.notes) save(updateItem(setlist, i, { notes }));
                  }}
                />
              )}
              <div className="item-actions">
                <button onClick={() => save(moveItem(setlist, i, i - 1))} disabled={i === 0} aria-label="Subir">
                  ↑
                </button>
                <button
                  onClick={() => save(moveItem(setlist, i, i + 1))}
                  disabled={i === setlist.items.length - 1}
                  aria-label="Bajar"
                >
                  ↓
                </button>
                {!it.notes && notesOpen !== it.uid && <button onClick={() => setNotesOpen(it.uid)}>Nota</button>}
                <button className="danger" onClick={() => save(removeItem(setlist, i))}>
                  Quitar
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      {setlist.items.length === 0 && <p className="empty">Agregá las canciones de este día.</p>}

      <div className="button-row">
        <button className="secondary-button" onClick={() => setPicking(true)}>
          + Agregar canción
        </button>
        {setlist.items.length > 0 && (
          <Link to={`/vivo/${setlist.id}/0`} className="primary-button">
            ▶ En vivo
          </Link>
        )}
      </div>

      {setlist.items.length > 0 && (
        <div className="button-row">
          <button className="secondary-button" onClick={share}>
            Compartir (WhatsApp)
          </button>
          <Link to={`/imprimir/repertorio/${setlist.id}`} className="secondary-button">
            Imprimir / PDF
          </Link>
        </div>
      )}

      <button className="link-button danger delete-setlist" onClick={remove}>
        Eliminar repertorio
      </button>

      {picking && (
        <SongPicker
          title="Agregar canción"
          notation={notation}
          suggest={(song) => suggestKey(song, history, setlist.directorId, current)}
          onPick={(song, key) => {
            save(addItem(setlist, { songId: song.id, key }));
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}
