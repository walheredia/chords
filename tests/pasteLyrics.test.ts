import { describe, expect, it } from 'vitest';
import { parseChordPro } from '../src/lib/chordpro';
import { applyLyrics, hasTemplate, templateSlots } from '../src/lib/pasteLyrics';

const template = `{title: Prueba}
{keys: C}

# comentario
{start_of_verse: Verso}
[1]@Alfa [1/3]@beta
[4]@
~
{end_of_verse}

{start_of_bridge: Puente}
[1]@Hola [6m]@Hola:2
[5]@hola [2m]@Rey
{end_of_bridge}
`;

describe('plantilla', () => {
  it('encuentra los renglones a completar', () => {
    expect(templateSlots(template)).toHaveLength(5);
    expect(hasTemplate(template)).toBe(true);
    expect(hasTemplate('{title: x}\n{start_of_verse}\n[1]Hola\n{end_of_verse}')).toBe(false);
  });

  it('el lector la muestra sin errores', () => {
    const { song, issues } = parseChordPro(template, 'prueba');
    expect(issues).toEqual([]);
    expect(song.sections[0].lines.map((l) => l.type)).toEqual(['chords', 'chords', 'comment']);
  });
});

describe('pegar letra', () => {
  const lyrics = `Álfa, uno y beta

Línea con cuatro
Sin acordes acá
Hola, hola
Hola al rey`;

  const r = applyLyrics(template, lyrics);

  it('pone cada grado delante de su palabra (sin importar acentos ni mayúsculas)', () => {
    const out = r.source.split('\n');
    expect(out[5]).toBe('[1]Álfa, uno y [1/3]beta');
    expect(out[6]).toBe('[4]Línea con cuatro');
    expect(out[7]).toBe('Sin acordes acá');
    expect(out[11]).toBe('[1]Hola, [6m]hola');
    expect(out[12]).toBe('[5]Hola al [2m]rey');
    expect(r.warnings).toEqual([]);
    expect(r.filled).toBe(5);
  });

  it('el resultado es una canción válida', () => {
    expect(parseChordPro(r.source, 'prueba').issues).toEqual([]);
    expect(hasTemplate(r.source)).toBe(false);
  });

  it('avisa si una palabra no está y deja el grado al principio', () => {
    const r2 = applyLyrics('{title: x}\n{start_of_verse}\n[1]@nada\n{end_of_verse}', 'Otra cosa');
    expect(r2.source.split('\n')[2]).toBe('[1]Otra cosa');
    expect(r2.warnings[0]).toContain('no encontré "nada"');
  });

  it('avisa si sobran o faltan renglones', () => {
    expect(applyLyrics(template, 'Alfa beta').warnings.join(' ')).toContain('Faltan 4');
    expect(applyLyrics(template, `${lyrics}\nextra`).warnings.join(' ')).toContain('sobraron 1');
  });
});
