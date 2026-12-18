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

describe('acordes al final del renglón', () => {
  it('@$ los pone después de la letra, en orden', () => {
    const r = applyLyrics('{title: x}\n{start_of_verse}\n[1]@Tú [2m7]@$ [1/3]@$ [4maj7]@$\n{end_of_verse}', 'El centro eres sólo Tú,');
    expect(r.source.split('\n')[2]).toBe('El centro eres sólo [1]Tú,[2m7][1/3][4maj7]');
    expect(r.warnings).toEqual([]);
  });
});

describe('palabra por su comienzo', () => {
  it('@sa* encuentra "santo" o "saaaannnto"', () => {
    const tpl = '{title: x}\n{start_of_verse}\n[5]@sa*\n{end_of_verse}';
    expect(applyLyrics(tpl, 'No hay nadie más santo').source.split('\n')[2]).toBe('No hay nadie más [5]santo');
    expect(applyLyrics(tpl, 'No hay nadie más saaaannnto').source.split('\n')[2]).toBe('No hay nadie más [5]saaaannnto');
  });
});

describe('grado adentro de una palabra', () => {
  it('@Je*+2 y @Je*:2+1', () => {
    const tpl = '{title: x}\n{start_of_verse}\n[6m]@Je* [5/3]@Je*+2 [2m]@Je*:2 [1]@Je*:2+1\n{end_of_verse}';
    expect(applyLyrics(tpl, 'Jesús. Jesús.').source.split('\n')[2]).toBe('[6m]Je[5/3]sús. [2m]J[1]esús.');
  });
  it('el desplazamiento no se pasa del final de la palabra', () => {
    const tpl = '{title: x}\n{start_of_verse}\n[1]@Él+9\n{end_of_verse}';
    expect(applyLyrics(tpl, 'A Él sea').source.split('\n')[2]).toBe('A Él[1] sea');
  });
});
