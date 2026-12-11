import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCatalog } from '../lib/songs';
import { keyName } from '../lib/transpose';
import { usePrefs } from '../store/prefs';

export default function SongListScreen() {
  const [query, setQuery] = useState('');
  const notation = usePrefs((s) => s.notation);
  const { search, edited } = useCatalog();
  const results = search(query);

  return (
    <div className="screen">
      <header className="screen-header">
        <div className="title-row">
          <h1>Canciones</h1>
          <Link to="/nueva" className="link-button">
            + Nueva
          </Link>
        </div>
        <input
          className="search"
          type="search"
          placeholder="Buscar por título o letra"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
        />
      </header>

      <ul className="song-list">
        {results.map((song) => (
          <li key={song.id}>
            <Link to={`/cancion/${song.id}`}>
              <span className="song-title">
                {song.title}
                {edited.has(song.id) && <span className="badge">editada en el iPhone</span>}
              </span>
              <span className="song-meta">
                {[song.original, song.artist].filter(Boolean).join(' · ')}
              </span>
              {song.keys.length > 0 && (
                <span className="song-keys">{song.keys.map((k) => keyName(k, notation)).join(' · ')}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      {results.length === 0 && <p className="empty">No hay canciones que coincidan con “{query}”.</p>}
    </div>
  );
}
