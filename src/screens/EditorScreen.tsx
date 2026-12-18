import { useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import SongBody from '../components/SongBody';
import { parseChordPro } from '../lib/chordpro';
import { db } from '../lib/db';
import { now } from '../lib/setlist';
import { getBundledSong, useCatalog, type Catalog } from '../lib/songs';
import { queueSong } from '../lib/sync';
import { applyLyrics, hasTemplate, templateSlots, type PasteResult } from '../lib/pasteLyrics';
import { slugify } from '../lib/syncLogic';
import { usePrefs } from '../store/prefs';

const TEMPLATE = `{title: }
{original: }
{artist: }
{tempo: }
{time: 4/4}
{keys: C}

{start_of_verse: Verso}

{end_of_verse}

{start_of_chorus: Coro}

{end_of_chorus}
`;

const QUICK = ['1', '2m', '3m', '4', '5', '6m', '5/3', '1/3', '4/1', 'b7'];

export default function EditorScreen() {
  const { id } = useParams();
  const catalog = useCatalog();
  // Espera a leer las ediciones del teléfono para no abrir una versión vieja.
  if (!catalog.ready) return null;
  return <Editor id={id} catalog={catalog} />;
}

function Editor({ id, catalog }: { id?: string; catalog: Catalog }) {
  const isNew = !id;
  const existing = id ? catalog.getSong(id) : undefined;
  const navigate = useNavigate();
  const notation = usePrefs((s) => s.notation);
  const [source, setSource] = useState(existing?.source ?? TEMPLATE);
  const [preview, setPreview] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteReport, setPasteReport] = useState<PasteResult | null>(null);
  const [saving, setSaving] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);

  const { song, issues } = useMemo(() => parseChordPro(source, id ?? 'nueva'), [source, id]);
  const newId = isNew ? slugify(song.title === 'nueva' ? '' : song.title) : id!;
  const idTaken = isNew && !!newId && !!catalog.getSong(newId);
  const titleMissing = !song.title || song.title === (id ?? 'nueva');
  const problems = [
    ...issues.filter((i) => !i.message.startsWith('Falta {title')).map((i) => `Línea ${i.line}: ${i.message}`),
    ...(titleMissing ? ['Falta el título: {title: ...}'] : []),
    ...(idTaken ? [`Ya existe una canción con ese título (${newId}).`] : []),
  ];

  if (id && !existing) return <Navigate to="/" replace />;

  /** Inserta "[grado]" donde está el cursor. */
  const insert = (degree: string) => {
    const el = area.current;
    if (!el) return;
    const text = `[${degree}]`;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    setSource(source.slice(0, start) + text + source.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + text.length, start + text.length);
    });
  };

  const save = async () => {
    if (problems.length || saving) return;
    setSaving(true);
    const songId = newId;
    const prev = await db.songEdits.get(songId);
    const base = prev?.baseSource ?? getBundledSong(songId)?.source;
    await db.songEdits.put({ id: songId, source, baseSource: base, updatedAt: now() });
    await queueSong(songId);
    navigate(`/cancion/${songId}`, { replace: true });
  };

  const back = isNew ? '/' : `/cancion/${id}`;
  const changed = source !== (existing?.source ?? TEMPLATE);

  return (
    <div className="screen editor">
      <header className="song-header">
        <div className="title-row">
          <Link to={back} className="back">
            ‹ Cancelar
          </Link>
          <button className="primary-button small" onClick={save} disabled={!!problems.length || !changed || saving}>
            Guardar
          </button>
        </div>
        <h1>{isNew ? 'Nueva canción' : 'Editar'}</h1>
      </header>

      {hasTemplate(source) && (
        <div className="paste-callout">
          <p>
            Esta canción tiene {templateSlots(source).length} renglones de grados esperando la letra.
          </p>
          <button className="primary-button small" onClick={() => setPasteOpen(true)}>
            Pegar letra
          </button>
        </div>
      )}

      {pasteReport && (
        <div className={pasteReport.warnings.length ? 'paste-report warn' : 'paste-report'}>
          <p>
            Completé {pasteReport.filled} de {pasteReport.slots} renglones. Revisá la vista previa y tocá Guardar.
          </p>
          {pasteReport.warnings.length > 0 && (
            <ul>
              {pasteReport.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="segmented">
        <button className={!preview ? 'on' : ''} onClick={() => setPreview(false)}>
          Texto
        </button>
        <button className={preview ? 'on' : ''} onClick={() => setPreview(true)}>
          Vista previa
        </button>
      </div>

      {!preview ? (
        <>
          <div className="quick-degrees" aria-label="Insertar grado">
            {QUICK.map((d) => (
              <button key={d} onMouseDown={(e) => e.preventDefault()} onClick={() => insert(d)}>
                {d}
              </button>
            ))}
          </div>
          <textarea
            ref={area}
            className="source-input"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
          />
        </>
      ) : (
        <div className="editor-preview">
          <h2>{song.title}</h2>
          <SongBody song={song} songKey={song.keys[0] ?? 'C'} notation={notation} showDegrees />
        </div>
      )}

      {pasteOpen && (
        <div className="sheet-backdrop" onClick={() => setPasteOpen(false)}>
          <div className="sheet" role="dialog" aria-label="Pegar letra" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-header">
              <h2>Pegar letra</h2>
              <button className="link-button" onClick={() => setPasteOpen(false)}>
                Cancelar
              </button>
            </div>
            <p className="muted">
              Pegá la letra completa, un renglón por línea y cada sección una sola vez (las repeticiones se manejan en
              vivo). Los renglones vacíos se ignoran.
            </p>
            <textarea
              className="source-input paste-input"
              autoFocus
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Pegá acá la letra…"
            />
            <button
              className="primary-button"
              disabled={!pasteText.trim()}
              onClick={() => {
                const result = applyLyrics(source, pasteText);
                setSource(result.source);
                setPasteReport(result);
                setPasteOpen(false);
                setPreview(true);
              }}
            >
              Aplicar
            </button>
          </div>
        </div>
      )}

      {problems.length > 0 && (
        <ul className="problems">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      <p className="muted editor-help">
        El grado va entre corchetes antes de la sílaba: <code>Te [1]amo Dios</code>. Al guardar, la canción se sube
        sola a GitHub.
      </p>
    </div>
  );
}
