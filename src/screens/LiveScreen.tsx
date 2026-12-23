import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import CapoSelect from '../components/CapoSelect';
import SongBody from '../components/SongBody';
import SongPicker from '../components/SongPicker';
import { saveSetlist, useDirectors, useHistory, useSetlist } from '../lib/library';
import { addItem, insertItemAt, removeItem, suggestKey, updateItem, type SetlistItem } from '../lib/setlist';
import { useCatalog } from '../lib/songs';
import { KEYS, capoShape, keyName, scaleChords, transposeKey, type Key } from '../lib/transpose';
import { useWakeLock } from '../lib/useWakeLock';
import { FONT_MAX, FONT_MIN, usePrefs } from '../store/prefs';

interface Toast {
  text: string;
  action?: { label: string; run: () => void };
}

export default function LiveScreen() {
  const { id = '', n = '0' } = useParams();
  const index = Number(n) || 0;
  const setlist = useSetlist(id);
  const { getSong } = useCatalog();
  const directors = useDirectors();
  const history = useHistory();
  const { notation, showDegrees, liveSizes, setLiveSize, set } = usePrefs();
  const [fitSize, setFitSize] = useState<number | null>(null);
  const [viewport, setViewport] = useState(() => `${window.innerWidth}x${window.innerHeight}`);
  const bodyRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [picking, setPicking] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  useWakeLock();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [index, id]);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  // Recalcular al girar la pantalla o cambiar el tamaño de la ventana.
  useEffect(() => {
    const onResize = () => setViewport(`${window.innerWidth}x${window.innerHeight}`);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const currentKey = setlist ? setlist.items[index]?.uid : undefined;
  const currentCapo = setlist ? setlist.items[index]?.capo : undefined;

  // Tamaño guardado para esta canción de este repertorio (sin guardar = Ajustar).
  const sizeKey = `${id}:${currentKey ?? ''}`;
  const sizeSetting = liveSizes[sizeKey] ?? 'fit';
  const liveFit = sizeSetting === 'fit';

  // "Ajustar": busca el tamaño de letra más grande con el que la canción entra entera.
  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!liveFit || !el) {
      setFitSize(null);
      return;
    }
    const top = el.getBoundingClientRect().top + window.scrollY;
    const bottom = navRef.current?.offsetHeight ?? 0;
    const available = window.innerHeight - top - bottom - 12;
    let lo = FONT_MIN;
    let hi = FONT_MAX;
    while (hi - lo > 0.5) {
      const mid = (lo + hi) / 2;
      el.style.fontSize = `${mid}px`;
      if (el.scrollHeight <= available) lo = mid;
      else hi = mid;
    }
    const size = Math.floor(lo * 2) / 2;
    el.style.fontSize = `${size}px`;
    setFitSize(size);
  }, [liveFit, currentKey, currentCapo, showDegrees, notation, viewport, index]);

  const shownSize = liveFit ? (fitSize ?? 20) : (sizeSetting as number);
  const resize = (delta: number) =>
    setLiveSize(sizeKey, Math.min(FONT_MAX, Math.max(FONT_MIN, Math.round(shownSize) + delta)));

  if (setlist === null) return <Navigate to="/repertorios" replace />;
  if (!setlist || !directors) return null;

  const total = setlist.items.length;
  if (total === 0) return <Navigate to={`/repertorio/${id}`} replace />;
  if (index >= total) return <Navigate to={`/vivo/${id}/${total - 1}`} replace />;

  const item = setlist.items[index];
  const song = getSong(item.songId);
  const director = directors.find((d) => d.id === setlist.directorId);
  const next = setlist.items[index + 1];
  const prev = index > 0 ? setlist.items[index - 1] : undefined;
  const go = (i: number) => i >= 0 && i < total && navigate(`/vivo/${id}/${i}`, { replace: true });

  const showToast = (t: Toast) => {
    window.clearTimeout(toastTimer.current);
    setToast(t);
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  };

  /** Cambia la tonalidad de esta canción en el repertorio (queda guardada y en el historial). */
  const changeKey = (key: Key) => {
    if (key !== item.key) void saveSetlist(updateItem(setlist, index, { key }));
  };

  const removeCurrent = async () => {
    const removed: SetlistItem = item;
    const at = index;
    const updated = removeItem(setlist, at);
    await saveSetlist(updated);
    if (updated.items.length === 0) {
      navigate(`/repertorio/${id}`, { replace: true });
      return;
    }
    if (at >= updated.items.length) go(updated.items.length - 1);
    showToast({
      text: `Quitada: ${song?.title ?? 'canción'}`,
      action: {
        label: 'Deshacer',
        run: async () => {
          await saveSetlist(insertItemAt(updated, removed, at));
          navigate(`/vivo/${id}/${at}`, { replace: true });
          setToast(null);
        },
      },
    });
  };

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50) go(dx < 0 ? index + 1 : index - 1);
  };

  return (
    <div className="live" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <header className="live-bar">
        <Link to={`/repertorio/${id}`} className="live-close" aria-label="Salir del modo en vivo">
          ✕
        </Link>
        <div className="live-title">
          <span className="live-count">
            {index + 1} de {total}
            {director && ` · ${director.name}`}
          </span>
          <strong>{song?.title ?? item.songId}</strong>
        </div>
        <div className="live-key-box">
          <button
            className="live-key-step"
            onClick={() => changeKey(transposeKey(item.key, -1))}
            aria-label="Bajar medio tono"
          >
            −½
          </button>
          <label className="live-key">
            <select value={item.key} onChange={(e) => changeKey(e.target.value as Key)} aria-label="Tonalidad">
              {KEYS.map((k) => (
                <option key={k} value={k}>
                  {keyName(k, notation)}
                </option>
              ))}
            </select>
            <span aria-hidden="true">{keyName(item.key, notation)}</span>
            {item.capo ? <small>capo {item.capo}</small> : null}
          </label>
          <button
            className="live-key-step"
            onClick={() => changeKey(transposeKey(item.key, 1))}
            aria-label="Subir medio tono"
          >
            +½
          </button>
        </div>
      </header>

      <div className="live-tools">
        <button
          className={liveFit ? 'on' : ''}
          aria-pressed={liveFit}
          onClick={() => setLiveSize(sizeKey, liveFit ? Math.round(shownSize) : 'fit')}
          title="Ajustar la letra para que la canción entre entera"
        >
          Ajustar
        </button>
        <button onClick={() => resize(-2)} disabled={shownSize <= FONT_MIN} aria-label="Letra más chica">
          A−
        </button>
        <button onClick={() => resize(2)} disabled={shownSize >= FONT_MAX} aria-label="Letra más grande">
          A+
        </button>
        <button
          className={showDegrees ? 'on' : ''}
          aria-pressed={showDegrees}
          onClick={() => set({ showDegrees: !showDegrees })}
        >
          Grados
        </button>
        <button onClick={() => setPicking(true)}>+ Agregar</button>
        <button
          className="danger"
          onClick={() => {
            if (confirm(`¿Quitar "${song?.title ?? 'esta canción'}" del repertorio?`)) void removeCurrent();
          }}
        >
          Quitar
        </button>
        <CapoSelect
          className="live-capo"
          value={item.capo ?? 0}
          onChange={(capo) => void saveSetlist(updateItem(setlist, index, { capo: capo || undefined }))}
        />
      </div>

      {item.notes && <p className="live-notes">{item.notes}</p>}

      <div className="live-body" ref={bodyRef} style={{ fontSize: shownSize }}>
        {song ? (
          <>
            {item.capo ? (
              <p className="capo-note">
                Capo {item.capo} · formas de <strong>{keyName(capoShape(item.key, item.capo), notation)}</strong>
              </p>
            ) : null}
            <SongBody
              song={song}
              songKey={capoShape(item.key, item.capo ?? 0)}
              notation={notation}
              showDegrees={showDegrees}
            />
          </>
        ) : (
          <p className="empty">Esta canción ya no está en el cancionero.</p>
        )}
      </div>

      <div className="live-bottom" ref={navRef}>
      {/* Grados de la tonalidad actual (con capo: las formas que se tocan) */}
      <div className="degree-strip" aria-label="Grados de la tonalidad">
        {scaleChords(capoShape(item.key, item.capo ?? 0), notation).map((d) => (
          <span key={d.degree} className="degree-cell">
            <small>{d.degree.replace('dim', '°')}</small>
            <strong>{d.chord}</strong>
          </span>
        ))}
      </div>
      <nav className="live-nav">
        <button onClick={() => go(index - 1)} disabled={!prev} className="live-prev">
          <small>‹ Anterior</small>
          <span className="live-nav-title">
            {prev ? `${getSong(prev.songId)?.title ?? prev.songId} · ${keyName(prev.key, notation)}` : 'Inicio'}
          </span>
        </button>
        <div className="live-current" aria-hidden="true">
          <small>
            {index + 1} de {total}
          </small>
          <span className="live-nav-title">
            {song?.title ?? item.songId} · {keyName(item.key, notation)}
          </span>
        </div>
        <button onClick={() => go(index + 1)} disabled={!next} className="live-next">
          <small>Sigue ›</small>
          <span className="live-nav-title">
            {next ? `${getSong(next.songId)?.title ?? next.songId} · ${keyName(next.key, notation)}` : 'Fin'}
          </span>
        </button>
      </nav>
      </div>

      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          {toast.action && <button onClick={toast.action.run}>{toast.action.label}</button>}
        </div>
      )}

      {picking && (
        <SongPicker
          title="Agregar después de esta"
          notation={notation}
          suggest={(s) => suggestKey(s, history, setlist.directorId, setlist)}
          onPick={async (picked, key) => {
            await saveSetlist(addItem(setlist, { songId: picked.id, key, addedLive: true }, index));
            setPicking(false);
            showToast({
              text: `Agregada: ${picked.title} (${keyName(key, notation)})`,
              action: { label: 'Ir', run: () => (navigate(`/vivo/${id}/${index + 1}`, { replace: true }), setToast(null)) },
            });
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}
