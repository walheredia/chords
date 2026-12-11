import { useEffect, useRef, useState } from 'react';
import type { Song } from '../lib/chordpro';
import { formatShortDate, type KeyHistoryEntry } from '../lib/setlist';
import { useCatalog } from '../lib/songs';
import { keyName, type Key, type Notation } from '../lib/transpose';

interface Props {
  title: string;
  notation: Notation;
  suggest: (song: Song) => { key: Key; from?: KeyHistoryEntry };
  onPick: (song: Song, key: Key) => void;
  onClose: () => void;
}

/** Hoja para buscar y elegir una canción, con la tonalidad sugerida al lado. */
export default function SongPicker({ title, notation, suggest, onPick, onClose }: Props) {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const { search } = useCatalog();
  const results = search(query);

  useEffect(() => {
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <h2>{title}</h2>
          <button className="link-button" onClick={onClose}>
            Cancelar
          </button>
        </div>
        <input
          ref={input}
          className="search"
          type="search"
          placeholder="Buscar por título o letra"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
        />
        <ul className="picker-list">
          {results.map((song) => {
            const s = suggest(song);
            return (
              <li key={song.id}>
                <button onClick={() => onPick(song, s.key)}>
                  <span className="song-title">{song.title}</span>
                  <span className="picker-key">
                    {keyName(s.key, notation)}
                    {s.from && <small>última vez {formatShortDate(s.from.date)}</small>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {results.length === 0 && <p className="empty">Sin resultados.</p>}
      </div>
    </div>
  );
}
