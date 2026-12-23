import { describe, expect, it } from 'vitest';
import { KEYS, normalizeKey, parseDegree, transposeDegree, transposeKey, type Key } from '../src/lib/transpose';

const t = (raw: string, key: Key, notation: 'american' | 'latin' = 'american') => transposeDegree(raw, key, notation);

describe('grados en las 12 tonalidades', () => {
  const steps = [0, 2, 4, 5, 7, 9, 11];
  for (const key of KEYS) {
    it(`escala mayor de ${key}`, () => {
      const tonic = KEYS.indexOf(key);
      for (let d = 1; d <= 7; d++) {
        expect(t(String(d), key)).toBe(KEYS[(tonic + steps[d - 1]) % 12]);
        expect(t(`b${d}`, key)).toBe(KEYS[(tonic + steps[d - 1] + 11) % 12]);
        expect(t(`#${d}`, key)).toBe(KEYS[(tonic + steps[d - 1] + 1) % 12]);
      }
    });
  }
});

describe('grafía siempre con sostenidos', () => {
  it.each([
    ['b7', 'C', 'A#'],
    ['4', 'F', 'A#'],
    ['b3', 'C', 'D#'],
    ['7', 'B', 'A#'],
    ['#4', 'C', 'F#'],
  ] as const)('%s en %s = %s', (raw, key, expected) => {
    expect(t(raw, key)).toBe(expected);
  });
});

describe('La bondad de Dios en C, G, D y F', () => {
  const table: [string, string, string, string, string][] = [
    ['1', 'C', 'G', 'D', 'F'],
    ['4', 'F', 'C', 'G', 'A#'],
    ['5', 'G', 'D', 'A', 'C'],
    ['6m', 'Am', 'Em', 'Bm', 'Dm'],
    ['5/3', 'G/B', 'D/F#', 'A/C#', 'C/E'],
    ['1/3', 'C/E', 'G/B', 'D/F#', 'F/A'],
  ];
  it.each(table)('%s', (raw, c, g, d, f) => {
    expect([t(raw, 'C'), t(raw, 'G'), t(raw, 'D'), t(raw, 'F')]).toEqual([c, g, d, f]);
  });
});

describe('bajo contado desde el acorde', () => {
  it.each([
    ['6m/3', 'C', 'Am/C'],
    ['1/5', 'D', 'D/A'],
    ['5/7', 'C', 'G/F'],
    ['1maj7/7', 'C', 'Cmaj7/B'],
    ['4/b3', 'C', 'F/G#'],
  ] as const)('%s en %s = %s', (raw, key, expected) => {
    expect(t(raw, key)).toBe(expected);
  });
});

describe('cifrado latino', () => {
  it('6m en C = Lam', () => expect(t('6m', 'C', 'latin')).toBe('Lam'));
  it('5/3 en G = Re/Fa#', () => expect(t('5/3', 'G', 'latin')).toBe('Re/Fa#'));
  it('4 en F = La#', () => expect(t('4', 'F', 'latin')).toBe('La#'));
});

describe('calidades', () => {
  it.each(['m7', 'sus4', 'sus2', 'add9', 'maj7', '7', 'dim', 'aug', '5', 'm7b5'])('copia "%s" sin cambios', (q) => {
    expect(t(`2${q}`, 'C')).toBe(`D${q}`);
  });
});

describe('grados inválidos', () => {
  it.each(['8', 'x', '5/', '0', 'm', '5/1', 'b', '4xyz', ''])('"%s" devuelve null', (raw) => {
    expect(parseDegree(raw)).toBeNull();
  });
});

describe('tonalidades', () => {
  it('transposeKey da la vuelta', () => {
    expect(transposeKey('B', 1)).toBe('C');
    expect(transposeKey('C', -1)).toBe('B');
  });
  it('normalizeKey pasa bemoles a sostenidos', () => {
    expect(normalizeKey('Bb')).toBe('A#');
    expect(normalizeKey('db')).toBe('C#');
    expect(normalizeKey('G')).toBe('G');
    expect(normalizeKey('H')).toBeNull();
  });
});

import { capoShape } from '../src/lib/transpose';

describe('capo', () => {
  it('suena en G con capo 2 → formas de F', () => expect(capoShape('G', 2)).toBe('F'));
  it('suena en C con capo 3 → formas de A', () => expect(capoShape('C', 3)).toBe('A'));
  it('sin capo, mismas formas', () => expect(capoShape('D', 0)).toBe('D'));
});

import { scaleChords } from '../src/lib/transpose';

describe('grados de la tonalidad', () => {
  it('en G', () => {
    expect(scaleChords('G', 'american').map((d) => `${d.degree}=${d.chord}`)).toEqual([
      '1=G', '2m=Am', '3m=Bm', '4=C', '5=D', '6m=Em', '7dim=F#dim',
    ]);
  });
  it('en latino', () => {
    expect(scaleChords('D', 'latin').map((d) => d.chord)).toEqual(['Re', 'Mim', 'Fa#m', 'Sol', 'La', 'Sim', 'Do#dim']);
  });
});
