/**
 * Valida todas las canciones de songs/. Si una tiene un error, el despliegue se frena.
 * Uso: npm run songs
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseChordPro } from '../src/lib/chordpro';
import { transposeDegree } from '../src/lib/transpose';

const dir = join(import.meta.dirname, '..', 'songs');
const files = readdirSync(dir).filter((f) => f.endsWith('.cho'));

describe('canciones', () => {
  it('hay al menos una canción', () => expect(files.length).toBeGreaterThan(0));

  it.each(files)('%s es válida', (file) => {
    const { song, issues } = parseChordPro(readFileSync(join(dir, file), 'utf8'), file.replace(/\.cho$/, ''));
    expect(issues.map((i) => `línea ${i.line}: ${i.message}`)).toEqual([]);
    expect(song.sections.length).toBeGreaterThan(0);
  });
});

describe('La bondad de Dios', () => {
  const { song } = parseChordPro(readFileSync(join(dir, 'la-bondad-de-dios.cho'), 'utf8'), 'la-bondad-de-dios');
  const chordsOf = (sectionIndex: number, key: 'C' | 'G') =>
    song.sections[sectionIndex].lines.map((l) =>
      l.type === 'lyric' ? l.segments.filter((s) => s.chord).map((s) => transposeDegree(s.chordRaw!, key)) : [],
    );

  it('verso en C', () => {
    expect(chordsOf(0, 'C')).toEqual([
      ['C'],
      ['F', 'C'],
      ['G/B', 'Am', 'F', 'G'],
      ['Am', 'F'],
      ['C', 'G/B', 'Am'],
      ['F', 'G', 'C'],
    ]);
  });

  it('coro en G', () => {
    expect(chordsOf(1, 'G')).toEqual([
      ['C', 'G'],
      ['C', 'G', 'D'],
      ['C', 'G', 'D/F#', 'Em'],
      ['C', 'D', 'G'],
    ]);
  });
});
