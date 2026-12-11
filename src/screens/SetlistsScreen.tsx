import { Link, useNavigate } from 'react-router-dom';
import { saveSetlist, useDirectors, useSetlists } from '../lib/library';
import { formatLongDate, nextSunday, now, sortSetlists, uid, type Setlist } from '../lib/setlist';

export default function SetlistsScreen() {
  const setlists = useSetlists();
  const directors = useDirectors();
  const navigate = useNavigate();

  const create = async () => {
    const date = nextSunday();
    const s: Setlist = { id: `${date}-${uid()}`, date, items: [], updatedAt: now() };
    await saveSetlist(s);
    navigate(`/repertorio/${s.id}`);
  };

  if (!setlists || !directors) return null;
  const names = new Map(directors.map((d) => [d.id, d.name]));
  const { upcoming, past } = sortSetlists(setlists);

  const row = (s: Setlist) => (
    <li key={s.id}>
      <Link to={`/repertorio/${s.id}`}>
        <span className="song-title">{formatLongDate(s.date)}</span>
        <span className="song-meta">
          {[s.title, s.directorId ? names.get(s.directorId) : 'Sin director'].filter(Boolean).join(' · ')}
        </span>
        <span className="song-keys">
          {s.items.length} {s.items.length === 1 ? 'canción' : 'canciones'}
        </span>
      </Link>
    </li>
  );

  return (
    <div className="screen">
      <header className="screen-header">
        <div className="title-row">
          <h1>Repertorios</h1>
          <Link to="/directores" className="link-button">
            Directores
          </Link>
        </div>
        <button className="primary-button" onClick={create}>
          + Nuevo repertorio
        </button>
      </header>

      {upcoming.length > 0 && (
        <>
          <h2 className="list-heading">Próximos</h2>
          <ul className="song-list">{upcoming.map(row)}</ul>
        </>
      )}
      {past.length > 0 && (
        <>
          <h2 className="list-heading">Anteriores</h2>
          <ul className="song-list">{past.map(row)}</ul>
        </>
      )}
      {setlists.length === 0 && (
        <p className="empty">
          Todavía no hay repertorios.
          <br />
          Creá el del próximo domingo con el botón de arriba.
        </p>
      )}
    </div>
  );
}
