import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import SongBody from '../components/SongBody';
import type { Song } from '../lib/chordpro';
import { useDirectors, useSetlist } from '../lib/library';
import { formatLongDate } from '../lib/setlist';
import { useCatalog } from '../lib/songs';
import { CAPO_MAX, capoShape, keyName, normalizeKey, type Key, type Notation } from '../lib/transpose';
import { usePrefs } from '../store/prefs';

interface PrintItem {
  song: Song;
  key: Key;
  capo: number;
  notes?: string;
}

/**
 * Vista para imprimir o guardar en PDF: un repertorio completo o una canción.
 * En el iPhone: Imprimir → pellizcar la vista previa → Compartir → Guardar en Archivos.
 */
export default function PrintScreen() {
  const { kind, id = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { getSong, ready } = useCatalog();
  const setlist = useSetlist(kind === 'repertorio' ? id : '');
  const directors = useDirectors();
  const notation = usePrefs((s) => s.notation);

  if (!ready) return null;

  let title = '';
  let subtitle = '';
  let items: PrintItem[] = [];

  if (kind === 'repertorio') {
    if (!setlist || !directors) return null;
    title = formatLongDate(setlist.date);
    subtitle = [setlist.title, directors.find((d) => d.id === setlist.directorId)?.name].filter(Boolean).join(' · ');
    items = setlist.items.flatMap((it) => {
      const song = getSong(it.songId);
      return song ? [{ song, key: it.key, capo: it.capo ?? 0, notes: it.notes }] : [];
    });
  } else {
    const song = getSong(id);
    if (!song) return <p className="empty">No se encontró la canción.</p>;
    const key = normalizeKey(params.get('key') ?? '') ?? song.keys[0] ?? 'C';
    const capo = Math.min(CAPO_MAX, Math.max(0, Number(params.get('capo')) || 0));
    items = [{ song, key, capo }];
  }

  return (
    <div className="print-page">
      <div className="print-toolbar no-print">
        <button className="link-button" onClick={() => navigate(-1)}>
          ‹ Volver
        </button>
        <button className="primary-button small" onClick={() => window.print()}>
          Imprimir / PDF
        </button>
      </div>

      {kind === 'repertorio' && (
        <header className="print-cover">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
          <ol>
            {items.map((it, i) => (
              <li key={i}>
                {it.song.title} · <strong>{keyName(it.key, notation)}</strong>
                {it.capo ? ` (capo ${it.capo})` : ''}
                {it.notes ? ` — ${it.notes}` : ''}
              </li>
            ))}
          </ol>
        </header>
      )}

      {items.map((it, i) => (
        <PrintSong key={i} item={it} notation={notation} />
      ))}
    </div>
  );
}

function PrintSong({ item, notation }: { item: PrintItem; notation: Notation }) {
  const { song, key, capo, notes } = item;
  const meta = [song.original, song.artist, song.tempo && `♩= ${song.tempo}`, song.time].filter(Boolean).join(' · ');
  return (
    <article className="print-song">
      <header>
        <h2>{song.title}</h2>
        <span className="print-key">
          {keyName(key, notation)}
          {capo ? ` · capo ${capo} (formas de ${keyName(capoShape(key, capo), notation)})` : ''}
        </span>
      </header>
      {meta && <p className="print-meta">{meta}</p>}
      {notes && <p className="print-notes">{notes}</p>}
      <SongBody song={song} songKey={capoShape(key, capo)} notation={notation} showDegrees={false} />
    </article>
  );
}
