import { useState } from 'react';
import { Link } from 'react-router-dom';
import { createDirector, saveDirector, useDirectors, useHistory } from '../lib/library';
import { formatShortDate, type Director } from '../lib/setlist';
import { useCatalog } from '../lib/songs';
import { keyName } from '../lib/transpose';
import { usePrefs } from '../store/prefs';

export default function DirectorsScreen() {
  const directors = useDirectors();
  const { getSong } = useCatalog();
  const history = useHistory();
  const notation = usePrefs((s) => s.notation);
  const [name, setName] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  if (!directors) return null;

  const add = async () => {
    if (!name.trim()) return;
    await createDirector(name);
    setName('');
  };

  const rename = async (d: Director) => {
    const newName = prompt('Nuevo nombre', d.name)?.trim();
    if (newName && newName !== d.name) await saveDirector({ ...d, name: newName });
  };

  return (
    <div className="screen">
      <header className="song-header">
        <Link to="/repertorios" className="back">
          ‹ Repertorios
        </Link>
        <h1>Directores</h1>
      </header>

      <div className="inline-form">
        <input
          className="text-input"
          placeholder="Nombre del director"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <button className="primary-button small" onClick={add} disabled={!name.trim()}>
          Agregar
        </button>
      </div>

      <ul className="song-list">
        {directors.map((d) => {
          // Última tonalidad de cada canción para este director
          const seen = new Set<string>();
          const songs = history.filter((h) => h.directorId === d.id && !seen.has(h.songId) && seen.add(h.songId));
          const isOpen = open === d.id;
          return (
            <li key={d.id}>
              <button className="director-row" onClick={() => setOpen(isOpen ? null : d.id)} aria-expanded={isOpen}>
                <span className="song-title">{d.name}</span>
                <span className="song-keys">
                  {songs.length} {songs.length === 1 ? 'canción' : 'canciones'} {isOpen ? '▴' : '▾'}
                </span>
              </button>
              {isOpen && (
                <div className="director-detail">
                  {songs.length === 0 && <p className="muted">Todavía no dirigió ningún repertorio.</p>}
                  {songs.map((h) => (
                    <Link
                      key={h.songId}
                      to={`/cancion/${h.songId}?key=${encodeURIComponent(h.key)}`}
                      className="history-row"
                    >
                      <span>{getSong(h.songId)?.title ?? h.songId}</span>
                      <span className="history-key">{keyName(h.key, notation)}</span>
                      <span className="muted">{formatShortDate(h.date)}</span>
                    </Link>
                  ))}
                  <button className="link-button" onClick={() => rename(d)}>
                    Cambiar nombre
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {directors.length === 0 && <p className="empty">Agregá a los directores del equipo.</p>}
    </div>
  );
}
