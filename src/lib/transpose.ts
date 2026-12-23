/**
 * Motor de transposición de VxV Chords.
 *
 * - Los grados son relativos a la escala mayor de la tonalidad (1 a 7).
 * - Se escribe siempre con sostenidos (#).
 * - El bajo (después de "/") se cuenta desde la fundamental del ACORDE:
 *   en C, "5/3" = G/B (G con su tercera en el bajo), "6m/3" = Am/C.
 */

export const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export type Key = (typeof KEYS)[number];

export type Notation = 'american' | 'latin';

const LATIN_NAMES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];

/** Semitonos de cada grado de la escala mayor. */
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];

export type Alt = -1 | 0 | 1;
export type DegreeNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface Degree {
  raw: string;
  alt: Alt;
  degree: DegreeNumber;
  quality: string;
  bass?: { alt: Alt; interval: 2 | 3 | 4 | 5 | 6 | 7 };
}

export interface Chord {
  root: number; // 0..11
  quality: string;
  bass?: number; // 0..11
}

const DEGREE_RE = /^([b#]?)([1-7])([^/]*)(?:\/([b#]?)([1-7]))?$/;
// Calidades permitidas: m, maj, min, dim, aug, sus, add, no, M, números, #, b, +, -, (, ), °, ø
const QUALITY_RE = /^(?:maj|min|dim|aug|sus|add|no|m|M|[0-9]|[#b+\-()°ø])*$/;

const toAlt = (s: string): Alt => (s === 'b' ? -1 : s === '#' ? 1 : 0);
const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** Lee un grado como "5/3", "6m", "b7", "4maj7". Devuelve null si no es válido. */
export function parseDegree(raw: string): Degree | null {
  const text = raw.trim();
  const m = DEGREE_RE.exec(text);
  if (!m) return null;
  const [, alt, degree, quality, bassAlt, bassInterval] = m;
  if (!QUALITY_RE.test(quality)) return null;
  const result: Degree = {
    raw: text,
    alt: toAlt(alt),
    degree: Number(degree) as DegreeNumber,
    quality,
  };
  if (bassInterval !== undefined) {
    const interval = Number(bassInterval);
    if (interval === 1) return null; // "/1" no tiene sentido: es el mismo acorde
    result.bass = { alt: toAlt(bassAlt ?? ''), interval: interval as 2 | 3 | 4 | 5 | 6 | 7 };
  }
  return result;
}

const isMinor = (q: string) => /^(m(?!aj)|min)/.test(q);
const isDiminished = (q: string) => /^(dim|°|ø|m7b5)/.test(q);
const isAugmented = (q: string) => /^(aug|\+)/.test(q);
const hasMajorSeventh = (q: string) => /(maj7|M7)/.test(q);
const isDiminishedSeventh = (q: string) => /^(dim7|°7)/.test(q);

/** Semitonos entre la fundamental del acorde y la nota del bajo. */
function bassSemitones(interval: number, quality: string): number {
  switch (interval) {
    case 2:
      return 2;
    case 3:
      return isMinor(quality) || isDiminished(quality) ? 3 : 4;
    case 4:
      return 5;
    case 5:
      return isDiminished(quality) ? 6 : isAugmented(quality) ? 8 : 7;
    case 6:
      return 9;
    case 7:
      if (hasMajorSeventh(quality)) return 11;
      if (isDiminishedSeventh(quality)) return 9;
      return 10;
    default:
      return 0;
  }
}

/** Convierte un grado en un acorde (números de semitono) para la tonalidad dada. */
export function degreeToChord(d: Degree, key: Key): Chord {
  const tonic = KEYS.indexOf(key);
  const root = mod12(tonic + MAJOR_SCALE[d.degree - 1] + d.alt);
  const chord: Chord = { root, quality: d.quality };
  if (d.bass) {
    chord.bass = mod12(root + bassSemitones(d.bass.interval, d.quality) + d.bass.alt);
  }
  return chord;
}

export function noteName(semitone: number, notation: Notation): string {
  const i = mod12(semitone);
  return notation === 'latin' ? LATIN_NAMES[i] : KEYS[i];
}

export function formatChord(c: Chord, notation: Notation): string {
  const bass = c.bass === undefined ? '' : `/${noteName(c.bass, notation)}`;
  return `${noteName(c.root, notation)}${c.quality}${bass}`;
}

/** Atajo: grado en texto → acorde en texto. Devuelve null si el grado no es válido. */
export function transposeDegree(raw: string, key: Key, notation: Notation = 'american'): string | null {
  const d = parseDegree(raw);
  return d ? formatChord(degreeToChord(d, key), notation) : null;
}

export function transposeKey(key: Key, semitones: number): Key {
  return KEYS[mod12(KEYS.indexOf(key) + semitones)];
}

/**
 * Con capo, qué formas de acordes se tocan para que suene en `key`.
 * Ej.: suena en G con capo 2 → se tocan formas de F.
 */
export function capoShape(key: Key, capo: number): Key {
  return transposeKey(key, -capo);
}

export const CAPO_MAX = 9;

/** Los 7 grados de la escala mayor con su acorde en la tonalidad dada (para consulta rápida). */
export function scaleChords(key: Key, notation: Notation): { degree: string; chord: string }[] {
  const qualities = ['', 'm', 'm', '', '', 'm', 'dim'];
  return qualities.map((q, i) => {
    const degree = `${i + 1}${q}`;
    return { degree, chord: transposeDegree(degree, key, notation) ?? '' };
  });
}

const FLAT_TO_SHARP: Record<string, Key> = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#', Cb: 'B', Fb: 'E' };

/** Acepta "C", "c#", "Bb", etc. y devuelve la tonalidad con sostenidos, o null. */
export function normalizeKey(input: string): Key | null {
  const t = input.trim();
  if (!t) return null;
  const k = t[0].toUpperCase() + t.slice(1);
  if ((KEYS as readonly string[]).includes(k)) return k as Key;
  return FLAT_TO_SHARP[k] ?? null;
}

export function keyName(key: Key, notation: Notation): string {
  return noteName(KEYS.indexOf(key), notation);
}
