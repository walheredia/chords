import type { Line, Segment, Song } from '../lib/chordpro';
import { degreeToChord, formatChord, type Degree, type Key, type Notation } from '../lib/transpose';

interface Props {
  song: Song;
  songKey: Key;
  notation: Notation;
  showDegrees: boolean;
}

/** Muestra la canción con los acordes transportados sobre su sílaba. */
export default function SongBody({ song, songKey, notation, showDegrees }: Props) {
  const label = (d: Degree) => formatChord(degreeToChord(d, songKey), notation);

  return (
    <div className="song-body">
      {song.sections.map((section, si) => (
        <section className="song-section" key={si}>
          {section.label && <h3 className="section-label">{section.label}</h3>}
          {section.lines.map((line, li) => (
            <LineView key={li} line={line} label={label} showDegrees={showDegrees} />
          ))}
        </section>
      ))}
    </div>
  );
}

interface LineProps {
  line: Line;
  label: (d: Degree) => string;
  showDegrees: boolean;
}

function ChordLabel({ degree, raw, label, showDegrees }: { degree?: Degree; raw?: string; label: (d: Degree) => string; showDegrees: boolean }) {
  if (raw === undefined) return <span className="ch">{' '}</span>;
  if (!degree) return <span className="ch invalid" title="Grado inválido">{raw}?</span>;
  return (
    <span className="ch">
      {label(degree)}
      {showDegrees && <span className="deg">{degree.raw}</span>}
    </span>
  );
}

interface Piece extends Segment {
  /** true si este pedazo es la continuación de un segmento con acorde. */
  continuation?: boolean;
}

/** Agrupa los pedazos en palabras, para que una palabra nunca se corte al pasar de renglón. */
function toWords(segments: Segment[]): Piece[][] {
  const pieces: Piece[] = [];
  for (const seg of segments) {
    // Corta después de cada espacio, conservándolo (equivale a split(/(?<=\s)/)).
    const parts = seg.text.match(/[^\s]*\s+|[^\s]+$/g) ?? [''];
    parts.forEach((text, i) =>
      pieces.push(i === 0 ? { ...seg, text } : { text, continuation: true }),
    );
  }
  const words: Piece[][] = [];
  let current: Piece[] = [];
  for (const p of pieces) {
    // Un acorde sin letra al final de la línea se queda pegado a la última palabra.
    if (p.text === '' && current.length === 0 && words.length > 0) {
      words[words.length - 1].push(p);
      continue;
    }
    current.push(p);
    if (/\s$/.test(p.text)) {
      words.push(current);
      current = [];
    }
  }
  if (current.length) words.push(current);
  return words;
}

function LineView({ line, label, showDegrees }: LineProps) {
  if (line.type === 'comment') return <p className="comment">{line.text}</p>;

  if (line.type === 'bars') {
    // Agrupa por compás para que un compás no se corte al pasar de renglón.
    const measures: Segment[][] = [[]];
    for (const seg of line.segments) {
      const parts = seg.text.split(/(\|)/);
      parts.forEach((text, i) => {
        if (text === '|') {
          measures[measures.length - 1].push({ text: '|' });
          measures.push([]);
        } else if (i === 0) {
          measures[measures.length - 1].push({ ...seg, text });
        } else if (text) {
          measures[measures.length - 1].push({ text });
        }
      });
    }
    return (
      <div className="bars-row">
        {measures
          .filter((m) => m.length)
          .map((m, mi) => (
            <span className="measure" key={mi}>
              {m.map((p, pi) => (
                <span key={pi} className="bar-piece">
                  {p.chordRaw !== undefined && (
                    <ChordLabel degree={p.chord} raw={p.chordRaw} label={label} showDegrees={showDegrees} />
                  )}
                  {p.text.trim() && <span className={p.text.trim() === '|' ? 'bar-line' : 'beats'}>{p.text.trim()}</span>}
                </span>
              ))}
            </span>
          ))}
      </div>
    );
  }

  if (line.type === 'chords') {
    return (
      <div className="chord-row">
        {line.chords.map((d, i) => (
          <ChordLabel key={i} degree={d} raw={d.raw} label={label} showDegrees={showDegrees} />
        ))}
      </div>
    );
  }

  const hasChords = line.segments.some((s) => s.chordRaw !== undefined);
  if (!hasChords) return <p className="lyric-only">{line.segments.map((s) => s.text).join('')}</p>;

  return (
    <div className="line">
      {toWords(line.segments).map((word, wi) => (
        <span className="word" key={wi}>
          {word.map((p, pi) => (
            <span className="seg" key={pi}>
              <ChordLabel degree={p.chord} raw={p.chordRaw} label={label} showDegrees={showDegrees} />
              <span className="lyr">{p.text || ' '}</span>
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}
