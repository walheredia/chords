/**
 * "Pegar letra": completa una plantilla de grados con la letra que pega el usuario.
 *
 * En la plantilla, cada renglón de letra es un renglón de grados con la palabra donde cae cada uno:
 *   [1]@Cristo [1/3]@manso      → "[1]Cristo, [1/3]manso y humilde"
 *   [6m]@Hosanna:2              → el grado va delante de la 2.ª aparición de "Hosanna"
 *   [4]@                        → sin palabra: va al principio del renglón
 *   [5]@$                       → al final del renglón (acordes después de la letra)
 *   [5]@sa*                     → delante de la primera palabra que empieza con "sa"
 *   [1]@Jesús+3                 → 3 letras adentro de la palabra (Jes[1]ús)
 *   ~                           → renglón de letra sin acordes
 * Los renglones de letra se reparten en orden, uno por renglón de la plantilla.
 */

const TEMPLATE_LINE = /^\s*(\[[^\]]+\](@[^\s[\]]*)?\s*)+$/;
const ITEM = /\[([^\]]+)\](?:@([^\s[\]:+]*)(?::(\d+))?(?:\+(\d+))?)?/g;

/** ¿Es un renglón de plantilla (grados con o sin @palabra, o "~")? */
export function isTemplateLine(line: string): boolean {
  return line.trim() === '~' || (TEMPLATE_LINE.test(line) && line.includes('@'));
}

const isDirective = (line: string) => /^\s*\{.*\}\s*$/.test(line);

/** Renglones de plantilla que todavía hay que completar (también los de solo grados dentro de secciones). */
export function templateSlots(source: string): number[] {
  const lines = source.split(/\r?\n/);
  const slots: number[] = [];
  let inSection = false;
  lines.forEach((line, i) => {
    const t = line.trim();
    if (/^\{\s*(start_of_|so[vcb]\b)/i.test(t)) inSection = true;
    else if (/^\{\s*(end_of_|eo[vcb]\b)/i.test(t)) inSection = false;
    if (!inSection || isDirective(line) || !t || t.startsWith('#')) return;
    if (isTemplateLine(line)) slots.push(i);
  });
  return slots;
}

export const hasTemplate = (source: string) => templateSlots(source).length > 0;

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Posición y largo de la n-ésima aparición de una palabra (sin importar acentos ni mayúsculas). */
function findWord(line: string, word: string, nth: number): { at: number; len: number } | null {
  const prefix = word.endsWith('*');
  const target = fold(prefix ? word.slice(0, -1) : word);
  const re = /[A-Za-zÀ-ÖØ-öø-ÿ0-9']+/g;
  let count = 0;
  for (const m of line.matchAll(re)) {
    const w = fold(m[0]);
    if ((prefix ? w.startsWith(target) : w === target) && ++count === nth) return { at: m.index!, len: m[0].length };
  }
  return null;
}

export interface PasteResult {
  source: string;
  /** Renglones de la plantilla completados. */
  filled: number;
  slots: number;
  lyricLines: number;
  /** Avisos para revisar (palabras no encontradas, renglones de más o de menos). */
  warnings: string[];
}

/** Completa la plantilla con la letra pegada. */
export function applyLyrics(source: string, lyricsText: string): PasteResult {
  const lines = source.split(/\r?\n/);
  const slots = templateSlots(source);
  const lyrics = lyricsText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const warnings: string[] = [];
  const count = Math.min(slots.length, lyrics.length);

  for (let k = 0; k < count; k++) {
    const lineIndex = slots[k];
    const template = lines[lineIndex].trim();
    const lyric = lyrics[k];
    if (template === '~') {
      lines[lineIndex] = lyric;
      continue;
    }
    // Calcula dónde va cada grado y los inserta de derecha a izquierda.
    const inserts: { at: number; chord: string }[] = [];
    let lastAt = 0;
    for (const m of template.matchAll(ITEM)) {
      const [, chord, word, nth, offset] = m;
      let at = -1;
      if (word === '$') at = lyric.length;
      else if (word) {
        const found = findWord(lyric, word, Number(nth) || 1);
        if (found) at = found.at + Math.min(Number(offset) || 0, found.len);
      }
      if (word && at < 0) {
        warnings.push(`Renglón "${lyric}": no encontré "${word}"; dejé [${chord}] en su lugar aproximado.`);
      }
      if (at < 0) at = lastAt;
      inserts.push({ at, chord });
      lastAt = at;
    }
    let result = lyric;
    inserts
      .map((ins, order) => ({ ...ins, order }))
      .sort((a, b) => b.at - a.at || b.order - a.order)
      .forEach(({ at, chord }) => {
        result = `${result.slice(0, at)}[${chord}]${result.slice(at)}`;
      });
    lines[lineIndex] = result;
  }

  if (lyrics.length > slots.length) {
    warnings.push(
      `La letra tiene ${lyrics.length} renglones y la plantilla ${slots.length}: sobraron ${lyrics.length - slots.length}. Si la letra repite secciones, pegá cada sección una sola vez.`,
    );
  } else if (lyrics.length < slots.length) {
    warnings.push(`Faltan ${slots.length - lyrics.length} renglones de letra: quedaron sin completar.`);
  }

  return { source: lines.join('\n'), filled: count, slots: slots.length, lyricLines: lyrics.length, warnings };
}
