import { describe, expect, it } from 'vitest';
import type { Setlist } from '../src/lib/setlist';
import { decideSetlist, decideSong, decodeBase64, encodeBase64, mergeDirectors, slugify } from '../src/lib/syncLogic';

const s = (over: Partial<Setlist> = {}): Setlist => ({
  id: 'a',
  date: '2026-12-13',
  items: [],
  updatedAt: '2026-12-10T10:00:00Z',
  ...over,
});

describe('base64 con acentos y símbolos', () => {
  it('ida y vuelta', () => {
    const text = 'Tú cerca estás · persiguiéndome ♩= 57 ñ';
    expect(decodeBase64(encodeBase64(text))).toBe(text);
  });
  it('acepta saltos de línea como los manda GitHub', () => {
    const b64 = encodeBase64('Canción larga\n'.repeat(50));
    expect(decodeBase64(b64.replace(/(.{60})/g, '$1\n'))).toBe('Canción larga\n'.repeat(50));
  });
});

describe('repertorios', () => {
  it('sube si no existe en GitHub', () => expect(decideSetlist(s(), null)).toBe('push'));
  it('sube si el del celular es más nuevo', () =>
    expect(decideSetlist(s({ title: 'nuevo', updatedAt: '2026-12-11T00:00:00Z' }), s())).toBe('push'));
  it('trae el de GitHub si se editó después en la compu', () =>
    expect(decideSetlist(s(), s({ updatedAt: '2026-12-12T00:00:00Z' }))).toBe('pull'));
  it('no hace nada si son iguales', () => expect(decideSetlist(s(), s())).toBe('skip'));
  it('borra en GitHub si se eliminó en el celular', () => {
    expect(decideSetlist(s({ deleted: true }), s())).toBe('delete');
    expect(decideSetlist(s({ deleted: true }), null)).toBe('skip');
  });
});

describe('canciones', () => {
  it('sube una canción nueva', () => expect(decideSong({ source: 'nueva' }, null)).toBe('push'));
  it('sube una edición si GitHub no cambió', () =>
    expect(decideSong({ source: 'editada', baseSource: 'original' }, 'original')).toBe('push'));
  it('conflicto si cambió en la compu mientras se editaba en el celular', () =>
    expect(decideSong({ source: 'editada', baseSource: 'original' }, 'cambiada en la compu')).toBe('conflict'));
  it('conflicto si la canción "nueva" ya existe con otro texto', () =>
    expect(decideSong({ source: 'nueva' }, 'otra')).toBe('conflict'));
  it('no hace nada si ya está igual', () => expect(decideSong({ source: 'x', baseSource: 'y' }, 'x')).toBe('skip'));
});

describe('directores', () => {
  it('une por id, gana el más nuevo y mantiene el orden alfabético', () => {
    const remote = [
      { id: '1', name: 'Ana', updatedAt: '2026-12-01' },
      { id: '2', name: 'Luis', updatedAt: '2026-12-01' },
    ];
    const local = [
      { id: '1', name: 'Ana María', updatedAt: '2026-12-05' },
      { id: '3', name: 'Beto', updatedAt: '2026-12-05' },
    ];
    expect(mergeDirectors(remote, local).map((d) => d.name)).toEqual(['Ana María', 'Beto', 'Luis']);
  });
});

describe('slugify', () => {
  it('título a nombre de archivo', () => {
    expect(slugify('La bondad de Dios')).toBe('la-bondad-de-dios');
    expect(slugify('¡Él es Señor!')).toBe('el-es-senor');
  });
});

import { decidePull } from '../src/lib/syncLogic';

describe('traer repertorios de otros dispositivos', () => {
  it('toma uno que no existe en este dispositivo', () => expect(decidePull(undefined, s(), false)).toBe('take'));
  it('toma el de GitHub si es más nuevo', () =>
    expect(decidePull(s(), s({ updatedAt: '2026-12-12T00:00:00Z' }), false)).toBe('take'));
  it('se queda con el local si es más nuevo', () =>
    expect(decidePull(s({ updatedAt: '2026-12-12T00:00:00Z' }), s(), false)).toBe('keep'));
  it('no pisa cambios locales sin subir', () =>
    expect(decidePull(s(), s({ updatedAt: '2026-12-12T00:00:00Z' }), true)).toBe('keep'));
});
