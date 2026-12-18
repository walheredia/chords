/**
 * Lector de ChordPro con grados.
 *
 *   {title: La bondad de Dios}
 *   {start_of_verse: Verso}
 *   Te [1]amo Dios
 *   {end_of_verse}
 */
import { normalizeKey, parseDegree, type Degree, type Key } from './transpose';

export type SectionKind = 'verse' | 'chorus' | 'bridge' | 'part';

export interface Segment {
  chord?: Degree;
  /** Texto del grado tal como se escribió (para mostrar errores). */
  chordRaw?: string;
  text: string;
}

export type Line =
  | { type: 'lyric'; segments: Segment[] }
  | { type: 'chords'; chords: Degree[] }
  /** Compases: [4] / / / | [5] / / / | */
  | { type: 'bars'; segments: Segment[] }
  | { type: 'comment'; text: string };

export interface Section {
  kind: SectionKind;
  label: string;
  lines: Line[];
}

export interface Song {
  id: string;
  title: string;
  original?: string;
  artist?: string;
  tempo?: number;
  time?: string;
  keys: Key[];
  sections: Section[];
  source: string;
}

export interface ParseIssue {
  line: number;
  message: string;
}

export interface ParseResult {
  song: Song;
  issues: ParseIssue[];
}

const DIRECTIVE_RE = /^\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}$/i;
const CHORD_RE = /\[([^\]]*)\]/g;

const SECTION_LABELS: Record<SectionKind, string> = {
  verse: 'Verso',
  chorus: 'Coro',
  bridge: 'Puente',
  part: '',
};

const START: Record<string, SectionKind> = {
  start_of_verse: 'verse',
  sov: 'verse',
  start_of_chorus: 'chorus',
  soc: 'chorus',
  start_of_bridge: 'bridge',
  sob: 'bridge',
  start_of_part: 'part',
};

export function parseChordPro(source: string, id: string): ParseResult {
  const issues: ParseIssue[] = [];
  const song: Song = { id, title: id, keys: [], sections: [], source };
  let current: Section | null = null;

  const ensureSection = () => {
    if (!current) {
      current = { kind: 'part', label: '', lines: [] };
      song.sections.push(current);
    }
    return current;
  };

  source.split(/\r?\n/).forEach((rawLine, index) => {
    const lineNo = index + 1;
    const line = rawLine.replace(/\s+$/, '');
    if (!line.trim() || line.trim().startsWith('#')) return;

    const directive = DIRECTIVE_RE.exec(line.trim());
    if (directive) {
      const name = directive[1].toLowerCase();
      const value = (directive[2] ?? '').trim();
      switch (name) {
        case 'title':
        case 't':
          song.title = value;
          break;
        case 'original':
        case 'subtitle':
        case 'st':
          song.original = value;
          break;
        case 'artist':
          song.artist = value;
          break;
        case 'tempo': {
          const n = Number(value);
          if (Number.isFinite(n) && n > 0) song.tempo = n;
          else issues.push({ line: lineNo, message: `Tempo inválido: "${value}"` });
          break;
        }
        case 'time':
          song.time = value;
          break;
        case 'keys':
        case 'key':
          for (const k of value.split(/[\s,]+/).filter(Boolean)) {
            const key = normalizeKey(k);
            if (key) song.keys.push(key);
            else issues.push({ line: lineNo, message: `Tonalidad desconocida: "${k}"` });
          }
          break;
        case 'comment':
        case 'c':
          ensureSection().lines.push({ type: 'comment', text: value });
          break;
        default:
          if (name in START) {
            const kind = START[name];
            current = { kind, label: value || SECTION_LABELS[kind], lines: [] };
            song.sections.push(current);
          } else if (name.startsWith('end_of_') || ['eov', 'eoc', 'eob'].includes(name)) {
            current = null;
          } else {
            issues.push({ line: lineNo, message: `Directiva desconocida: {${name}}` });
          }
      }
      return;
    }

    // Plantilla sin completar (ver pasteLyrics.ts): "~" es un renglón de letra sin acordes.
    if (line.trim() === '~') {
      ensureSection().lines.push({ type: 'comment', text: '(renglón de letra)' });
      return;
    }
    ensureSection().lines.push(parseLyricLine(line, lineNo, issues));
  });

  if (song.title === id) issues.push({ line: 1, message: 'Falta {title: ...}' });
  return { song, issues };
}

function parseLyricLine(line: string, lineNo: number, issues: ParseIssue[]): Line {
  const segments: Segment[] = [];
  let lastIndex = 0;
  let pendingChord: { degree?: Degree; raw: string } | null = null;

  const pushText = (text: string) => {
    if (pendingChord) {
      segments.push({ chord: pendingChord.degree, chordRaw: pendingChord.raw, text });
      pendingChord = null;
    } else if (text) {
      segments.push({ text });
    }
  };

  for (const match of line.matchAll(CHORD_RE)) {
    const before = line.slice(lastIndex, match.index);
    if (before || pendingChord) pushText(before);
    const raw = match[1].trim();
    const degree = parseDegree(raw) ?? undefined;
    if (!degree) issues.push({ line: lineNo, message: `Grado inválido: [${raw}]` });
    pendingChord = { degree, raw };
    lastIndex = match.index + match[0].length;
  }
  pushText(line.slice(lastIndex));

  const hasChords = segments.some((s) => s.chordRaw !== undefined);
  const hasLyrics = segments.some((s) => s.text.trim() !== '');
  // Plantilla sin completar: [1]@palabra [4]@otra → se muestran solo los acordes.
  if (hasChords && segments.every((s) => /^\s*(@\S*)?\s*$/.test(s.text)) && segments.some((s) => s.text.includes('@'))) {
    return { type: 'chords', chords: segments.map((s) => s.chord).filter((c): c is Degree => !!c) };
  }
  // Solo acordes con barras y tiempos ("/", "|", "%"): es una línea de compases.
  if (hasChords && hasLyrics && segments.every((s) => /^[\s/|%.]*$/.test(s.text))) {
    return { type: 'bars', segments };
  }
  if (!hasLyrics && hasChords) {
    return {
      type: 'chords',
      chords: segments.map((s) => s.chord).filter((c): c is Degree => !!c),
    };
  }
  return { type: 'lyric', segments };
}

/** Texto plano de la letra (para el buscador). */
export function songPlainText(song: Song): string {
  return song.sections
    .flatMap((s) => s.lines)
    .map((l) => (l.type === 'lyric' ? l.segments.map((s) => s.text).join('') : l.type === 'comment' ? l.text : ''))
    .join(' ');
}
