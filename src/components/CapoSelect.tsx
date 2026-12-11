import { CAPO_MAX } from '../lib/transpose';

interface Props {
  value: number;
  onChange: (capo: number) => void;
  className?: string;
}

/** Selector de capo: "Sin capo", "Capo 1"… */
export default function CapoSelect({ value, onChange, className = '' }: Props) {
  return (
    <select
      className={`select capo-select ${value ? 'on' : ''} ${className}`}
      value={value}
      aria-label="Capo"
      onChange={(e) => onChange(Number(e.target.value))}
    >
      <option value={0}>Sin capo</option>
      {Array.from({ length: CAPO_MAX }, (_, i) => i + 1).map((n) => (
        <option key={n} value={n}>
          Capo {n}
        </option>
      ))}
    </select>
  );
}
