import { useEffect, useState } from 'react';

export default function RuntimeVersion() {
  const [commit, setCommit] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function loadVersion() {
      try {
        const response = await fetch('/version', { signal: controller.signal });
        if (!response.ok) throw new Error('Version unavailable');
        const value: unknown = await response.json();
        if (
          !value ||
          typeof value !== 'object' ||
          Object.keys(value).length !== 1 ||
          !('commit' in value) ||
          typeof value.commit !== 'string' ||
          !value.commit
        )
          throw new Error('Invalid version response');
        if (!controller.signal.aborted) setCommit(value.commit);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void loadVersion();
    return () => controller.abort();
  }, []);

  return (
    <footer className="runtime-version" aria-live="polite">
      <small>
        Phiên bản:{' '}
        {commit ? (
          <a href="/version" title={commit} target="_blank" rel="noreferrer">
            {commit === 'unknown' ? commit : commit.slice(0, 7)}
          </a>
        ) : (
          <span>{failed ? 'chưa tải được' : 'đang tải…'}</span>
        )}
      </small>
    </footer>
  );
}
