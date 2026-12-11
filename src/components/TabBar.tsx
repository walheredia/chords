import { NavLink, useLocation } from 'react-router-dom';

export default function TabBar() {
  const { pathname } = useLocation();
  const inSongs = pathname === '/' || pathname.startsWith('/cancion');
  const inSetlists = /^\/(repertorio|directores)/.test(pathname);

  return (
    <nav className="tabbar" aria-label="Secciones">
      <NavLink to="/" className={inSongs ? 'tab active' : 'tab'}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 18V5l12-2v13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="6" cy="18" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="18" cy="16" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
        <span>Canciones</span>
      </NavLink>
      <NavLink to="/repertorios" className={inSetlists ? 'tab active' : 'tab'}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="5" width="16" height="15" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M4 10h16M9 3v4M15 3v4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <span>Repertorios</span>
      </NavLink>
      <NavLink to="/ajustes" className={({ isActive }) => (isActive ? 'tab active' : 'tab')}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="16" cy="6" r="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="10" cy="12" r="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="18" cy="18" r="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
        <span>Ajustes</span>
      </NavLink>
    </nav>
  );
}
