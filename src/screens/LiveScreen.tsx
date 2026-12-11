import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import CapoSelect from '../components/CapoSelect';
import SongBody from '../components/SongBody';
import SongPicker from '../components/SongPicker';
import { saveSetlist, useDirectors, useHistory, useSetlist } from '../lib/library';
import { addItem, insertItemAt, removeItem, suggestKey, updateItem, type SetlistItem } from '../lib/setlist';
import { useCatalog } from '../lib/songs';
import { capoShape, keyName } from '../lib/transpose';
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
  const { notation, showDegrees, fontSize, set } = usePrefs();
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

  if (setlist === null) return <Navigate to="/repertorios" replace />;
  if (!setlist || !directors) return null;

  const total = setlist.items.length;
  if (total === 0) return <Navigate to={`/repertorio/${id}`} replace />;
  if (index >= total) return <Navigate to={`/vivo/${id}/${total - 1}`} replace />;

  const item = setlist.items[index];
  const song = getSong(item.songId);
  const director = directors.find((d) => d.id === setlist.directorId);
  const next = setlist.items[index + 1];
  const go = (i: number) => i >= 0 && i < total && navigate(`/vivo/${id}/${i}`, { replace: true });

  const showToast = (t: Toast) => {
    window.clearTimeout(toastTimer.current);
    setToast(t);
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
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
        <span className="live-key">
          {keyName(item.key, notation)}
          {item.capo ? <small>capo {item.capo}</small> : null}
        </span>
      </header>

      <div className="live-tools">
        <button onClick={() => setPicking(true)}>+ Agregar</button>
        <button className="danger" onClick={removeCurrent}>
          Quitar
        </button>
        <CapoSelect
          className="live-capo"
          value={item.capo ?? 0}
          onChange={(capo) => void saveSetlist(updateItem(setlist, index, { capo: capo || undefined }))}
        />
        <button
          className={showDegrees ? 'on' : ''}
          aria-pressed={showDegrees}
          onClick={() => set({ showDegrees: !showDegrees })}
        >
          Grados
        </button>
        <button onClick={() => set({ fontSize: Math.max(FONT_MIN, fontSize - 2) })} aria-label="Letra más chica">
          A−
        </button>
        <button onClick={() => set({ fontSize: Math.min(FONT_MAX, fontSize + 2) })} aria-label="Letra más grande">
          A+
        </button>
      </div>

      {item.notes && <p className="live-notes">{item.notes}</p>}

      <div className="live-body" style={{ fontSize: fontSize + 2 }}>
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

      <nav className="live-nav">
        <button onClick={() => go(index - 1)} disabled={index === 0}>
          ‹ Anterior
        </button>
        <button onClick={() => go(index + 1)} disabled={!next} className="live-next">
          {next ? (
            <>
              <small>Sigue</small>
              {getSong(next.songId)?.title ?? next.songId} · {keyName(next.key, notation)} ›
            </>
          ) : (
            'Fin'
          )}
        </button>
      </nav>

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
