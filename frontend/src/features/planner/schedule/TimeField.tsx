import { useEffect, useState } from 'react';

export function formatTime(minutes: number) {
  return Number.isFinite(minutes)
    ? `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
    : '';
}

export default function TimeField({
  label,
  value,
  end = false,
  onChange,
}: {
  label: string;
  value: number;
  end?: boolean;
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState(formatTime(value));
  const pattern = end
    ? '([01][0-9]|2[0-3]):[0-5][0-9]|24:00'
    : '([01][0-9]|2[0-3]):[0-5][0-9]';
  useEffect(() => {
    if (Number.isFinite(value))
      setText((current) => {
        const [hour, minute] = current.split(':').map(Number);
        return hour * 60 + minute === value ? current : formatTime(value);
      });
  }, [value]);
  return (
    <label>
      {label}
      <input
        required
        type="text"
        inputMode="numeric"
        placeholder="HH:MM"
        pattern={pattern}
        value={text}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          const [hour, minute] = next.split(':').map(Number);
          onChange(
            new RegExp(`^(?:${pattern})$`).test(next)
              ? hour * 60 + minute
              : NaN,
          );
        }}
      />
    </label>
  );
}
