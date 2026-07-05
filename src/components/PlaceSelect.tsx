import { NEIGHBORHOODS } from '../types';
import type { GeoPoint } from '../types';

interface PlaceSelectProps {
  label: string;
  value: string;
  onChange: (point: GeoPoint) => void;
}

export default function PlaceSelect({ label, value, onChange }: PlaceSelectProps) {
  return (
    <div>
      <label className="text-xs font-medium text-gray-500">{label}</label>
      <select
        value={value}
        onChange={(e) => {
          const point = NEIGHBORHOODS.find((n) => n.label === e.target.value);
          if (point) onChange(point);
        }}
        className="w-full border rounded-lg px-3 py-2 mt-1"
      >
        <option value="">Choisir un quartier</option>
        {NEIGHBORHOODS.map((n) => (
          <option key={n.label} value={n.label}>
            {n.label}
          </option>
        ))}
      </select>
    </div>
  );
}
