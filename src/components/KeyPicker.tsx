import { KEYS, keyName, type Key, type Notation } from '../lib/transpose';

interface Props {
  value: Key;
  usual: Key[];
  notation: Notation;
  onChange: (key: Key) => void;
}

/** Las 12 tonalidades; las habituales de la canción llevan un punto. */
export default function KeyPicker({ value, usual, notation, onChange }: Props) {
  return (
    <div className="key-picker" role="radiogroup" aria-label="Tonalidad">
      {KEYS.map((k) => (
        <button
          key={k}
          role="radio"
          aria-checked={k === value}
          className={`key${k === value ? ' selected' : ''}${usual.includes(k) ? ' usual' : ''}`}
          onClick={() => onChange(k)}
        >
          {keyName(k, notation)}
        </button>
      ))}
    </div>
  );
}
