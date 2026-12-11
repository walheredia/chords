import { describe, expect, it } from 'vitest';
import {
  addItem,
  formatLongDate,
  insertItemAt,
  keyHistory,
  lastKeysByDirector,
  mergeById,
  moveItem,
  nextSunday,
  removeItem,
  sortSetlists,
  suggestKey,
  type Setlist,
} from '../src/lib/setlist';

const base = (over: Partial<Setlist> = {}): Setlist => ({
  id: 's1',
  date: '2026-12-13',
  directorId: 'ana',
  items: [],
  updatedAt: '2026-12-01T00:00:00Z',
  ...over,
});

describe('fechas', () => {
  it('formato largo en español', () => {
    expect(formatLongDate('2026-12-13')).toBe('Domingo 13 de diciembre');
    expect(formatLongDate('2026-12-11')).toBe('Viernes 11 de diciembre');
  });
  it('próximo domingo', () => {
    expect(nextSunday(new Date(2026, 11, 11))).toBe('2026-12-13'); // viernes → domingo
    expect(nextSunday(new Date(2026, 11, 13))).toBe('2026-12-13'); // domingo → hoy
  });
});

describe('operaciones', () => {
  let s = base();
  s = addItem(s, { songId: 'a', key: 'C' });
  s = addItem(s, { songId: 'b', key: 'G' });
  s = addItem(s, { songId: 'c', key: 'D' });

  it('agrega al final', () => expect(s.items.map((i) => i.songId)).toEqual(['a', 'b', 'c']));

  it('agrega en vivo después de la actual', () => {
    const live = addItem(s, { songId: 'x', key: 'E', addedLive: true }, 0);
    expect(live.items.map((i) => i.songId)).toEqual(['a', 'x', 'b', 'c']);
    expect(live.items[1].addedLive).toBe(true);
  });

  it('quita y deshace en el mismo lugar', () => {
    const removed = removeItem(s, 1);
    expect(removed.items.map((i) => i.songId)).toEqual(['a', 'c']);
    const restored = insertItemAt(removed, s.items[1], 1);
    expect(restored.items.map((i) => i.songId)).toEqual(['a', 'b', 'c']);
  });

  it('mueve', () => {
    expect(moveItem(s, 2, 0).items.map((i) => i.songId)).toEqual(['c', 'a', 'b']);
    expect(moveItem(s, 0, -1)).toBe(s);
  });

  it('no modifica el original', () => expect(s.items).toHaveLength(3));
});

describe('historial de tonalidades', () => {
  const setlists: Setlist[] = [
    base({ id: 'nov08', date: '2026-11-08', items: [{ uid: '1', songId: 'bondad', key: 'G' }] }),
    base({ id: 'nov22', date: '2026-11-22', items: [{ uid: '2', songId: 'bondad', key: 'A' }] }),
    base({ id: 'nov29', date: '2026-11-29', directorId: 'luis', items: [{ uid: '3', songId: 'bondad', key: 'C' }] }),
    base({ id: 'dic13', date: '2026-12-13', items: [{ uid: '4', songId: 'bondad', key: 'D' }] }),
    base({ id: 'borrado', date: '2026-12-06', deleted: true, items: [{ uid: '5', songId: 'bondad', key: 'F' }] }),
  ];
  const history = keyHistory(setlists);
  const song = { id: 'bondad', keys: ['C' as const, 'G' as const] };

  it('sugiere la última del director, sin contar el repertorio actual ni los borrados', () => {
    const r = suggestKey(song, history, 'ana', { id: 'dic13', date: '2026-12-13' });
    expect(r.key).toBe('A');
    expect(r.from?.date).toBe('2026-11-22');
  });

  it('cada director tiene su propia tonalidad', () => {
    expect(suggestKey(song, history, 'luis', { id: 'nuevo', date: '2026-12-20' }).key).toBe('C');
  });

  it('sin historial usa la tonalidad habitual', () => {
    expect(suggestKey(song, history, 'pedro').key).toBe('C');
    expect(suggestKey({ id: 'otra', keys: [] }, history, 'ana').key).toBe('C');
  });

  it('no usa fechas posteriores al repertorio', () => {
    expect(suggestKey(song, history, 'ana', { id: 'nov15', date: '2026-11-15' }).key).toBe('G');
  });

  it('última tonalidad por director', () => {
    expect(lastKeysByDirector(history, 'bondad').map((h) => [h.directorId, h.key])).toEqual([
      ['ana', 'D'],
      ['luis', 'C'],
    ]);
  });
});

describe('mezcla repositorio + teléfono', () => {
  it('gana la versión más nueva y se quitan las borradas', () => {
    const repo = [base({ id: 'a', title: 'repo' }), base({ id: 'b' })];
    const local = [
      base({ id: 'a', title: 'local', updatedAt: '2026-12-05T00:00:00Z' }),
      base({ id: 'b', deleted: true, updatedAt: '2026-12-05T00:00:00Z' }),
    ];
    const merged = mergeById(repo, local);
    expect(merged.map((s) => [s.id, s.title])).toEqual([['a', 'local']]);
  });

  it('ordena próximos y pasados', () => {
    const { upcoming, past } = sortSetlists(
      [base({ id: 'x', date: '2026-12-20' }), base({ id: 'y', date: '2026-12-13' }), base({ id: 'z', date: '2026-12-06' })],
      '2026-12-11',
    );
    expect(upcoming.map((s) => s.id)).toEqual(['y', 'x']);
    expect(past.map((s) => s.id)).toEqual(['z']);
  });
});

import { setlistShareText } from '../src/lib/setlist';

describe('compartir repertorio', () => {
  it('arma el texto para WhatsApp', () => {
    const s = base({
      title: 'Reunión de la mañana',
      items: [
        { uid: '1', songId: 'bondad', key: 'G', capo: 2 },
        { uid: '2', songId: 'senor', key: 'D', notes: 'solo voces al final' },
      ],
    });
    const text = setlistShareText(s, {
      director: 'Darío',
      title: (id) => ({ bondad: 'La bondad de Dios', senor: 'Él es Señor' })[id]!,
      key: (k) => k,
    });
    expect(text).toBe(
      'Domingo 13 de diciembre · Reunión de la mañana · Darío\n\n' +
        '1. La bondad de Dios · G (capo 2)\n' +
        '2. Él es Señor · D — solo voces al final',
    );
  });
});
