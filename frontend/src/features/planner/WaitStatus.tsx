import { useEffect, useState } from 'react';

/** What the page is waiting for. AI steps also count the seconds so far. */
export default function WaitStatus({
  text,
  timed,
}: {
  readonly text: string;
  readonly timed: boolean;
}) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!timed) return;
    const startedAt = Date.now();
    const timer = setInterval(
      () => setSeconds(Math.floor((Date.now() - startedAt) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [timed]);

  return (
    <div className="planner-wait">
      <span className="wait-spinner" aria-hidden="true" />
      <p role="status">{text}</p>
      {/* Outside the status, so a screen reader does not read every second. */}
      {timed && <span aria-hidden="true">{seconds} giây</span>}
    </div>
  );
}
