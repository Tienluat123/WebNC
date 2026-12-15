import { useState } from 'react';

export default function CopyButton({
  text,
  label,
}: {
  text: string;
  label: string;
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('failed');
    }
    setTimeout(() => setState('idle'), 2000);
  }
  return (
    <button type="button" onClick={copy}>
      {state === 'copied'
        ? '✓ Đã sao chép'
        : state === 'failed'
          ? 'Không sao chép được'
          : label}
    </button>
  );
}
