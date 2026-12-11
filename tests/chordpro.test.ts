import { describe, expect, it } from 'vitest';
import { parseChordPro } from '../src/lib/chordpro';

const sample = `{title: Canción de prueba}
{original: Test Song}
{artist: Autor}
{tempo: 72}
{time: 6/8}
{keys: C Bb}

{start_of_part: Intro}
[1] [4] [6m] [5]
{end_of_part}

{start_of_verse}
Te [1]amo Dios, aquí es[5/3]toy
{comment: x2}
{end_of_verse}

{start_of_chorus: Coro final}
[4]Canción [9]inválida
{end_of_chorus}
`;

describe('parseChordPro', () => {
  const { song, issues } = parseChordPro(sample, 'prueba');

  it('lee los metadatos', () => {
    expect(song.title).toBe('Canción de prueba');
    expect(song.original).toBe('Test Song');
    expect(song.artist).toBe('Autor');
    expect(song.tempo).toBe(72);
    expect(song.time).toBe('6/8');
    expect(song.keys).toEqual(['C', 'A#']);
  });

  it('arma las secciones con sus nombres', () => {
    expect(song.sections.map((s) => [s.kind, s.label])).toEqual([
      ['part', 'Intro'],
      ['verse', 'Verso'],
      ['chorus', 'Coro final'],
    ]);
  });

  it('reconoce líneas solo de acordes', () => {
    const line = song.sections[0].lines[0];
    expect(line.type).toBe('chords');
    if (line.type === 'chords') expect(line.chords.map((c) => c.raw)).toEqual(['1', '4', '6m', '5']);
  });

  it('separa letra y acordes con acentos', () => {
    const line = song.sections[1].lines[0];
    expect(line).toEqual({
      type: 'lyric',
      segments: [
        { text: 'Te ' },
        { chord: expect.objectContaining({ raw: '1' }), chordRaw: '1', text: 'amo Dios, aquí es' },
        { chord: expect.objectContaining({ raw: '5/3' }), chordRaw: '5/3', text: 'toy' },
      ],
    });
  });

  it('lee comentarios', () => {
    expect(song.sections[1].lines[1]).toEqual({ type: 'comment', text: 'x2' });
  });

  it('informa grados inválidos con su línea, sin romper la canción', () => {
    expect(issues).toEqual([{ line: 18, message: 'Grado inválido: [9]' }]);
    const line = song.sections[2].lines[0];
    expect(line.type).toBe('lyric');
  });

  it('acorde al final de la línea', () => {
    const { song } = parseChordPro('{title: x}\nDesde que des[6m]pierto [4]', 'x');
    const line = song.sections[0].lines[0];
    expect(line.type === 'lyric' && line.segments.at(-1)).toEqual({
      chord: expect.objectContaining({ raw: '4' }),
      chordRaw: '4',
      text: '',
    });
  });
});

describe('compases', () => {
  it('reconoce una línea de compases con barras y tiempos', () => {
    const { song, issues } = parseChordPro('{title: x}\n[4] / / / | [5] / / / | [6m] / / [5/3] |', 'compases');
    expect(issues).toEqual([]);
    const line = song.sections[0].lines[0];
    expect(line.type).toBe('bars');
    if (line.type === 'bars') {
      expect(line.segments.filter((s) => s.chord).map((s) => s.chordRaw)).toEqual(['4', '5', '6m', '5/3']);
    }
  });
  it('una línea con letra sigue siendo letra', () => {
    const { song } = parseChordPro('{title: x}\n[4]Hola / chau', 'x');
    expect(song.sections[0].lines[0].type).toBe('lyric');
  });
});
