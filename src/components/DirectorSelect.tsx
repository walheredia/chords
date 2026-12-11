import { useState } from 'react';
import { createDirector } from '../lib/library';
import type { Director } from '../lib/setlist';

interface Props {
  directors: Director[];
  value?: string;
  onChange: (directorId: string) => void;
}

const NEW = '__new__';

/** Selector de director con opción para crear uno nuevo en el momento. */
export default function DirectorSelect({ directors, value, onChange }: Props) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');

  const add = async () => {
    if (!name.trim()) return;
    const d = await createDirector(name);
    setAdding(false);
    setName('');
    onChange(d.id);
  };

  if (adding) {
    return (
      <div className="inline-form">
        <input
          className="text-input"
          autoFocus
          placeholder="Nombre del director"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <button className="primary-button small" onClick={add} disabled={!name.trim()}>
          Agregar
        </button>
        <button className="link-button" onClick={() => setAdding(false)}>
          Cancelar
        </button>
      </div>
    );
  }

  return (
    <select
      className="select"
      value={value ?? ''}
      onChange={(e) => (e.target.value === NEW ? setAdding(true) : onChange(e.target.value))}
    >
      <option value="" disabled>
        Elegir director…
      </option>
      {directors.map((d) => (
        <option key={d.id} value={d.id}>
          {d.name}
        </option>
      ))}
      <option value={NEW}>+ Nuevo director…</option>
    </select>
  );
}
