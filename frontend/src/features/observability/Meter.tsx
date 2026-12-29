/** A decorative bar; the exact value is always written beside it. */
export default function Meter({ share }: Readonly<{ share: number }>) {
  return (
    <span className="obs-bar" aria-hidden="true">
      <span style={{ width: `${Math.min(share, 1) * 100}%` }} />
    </span>
  );
}
