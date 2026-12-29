import { problemMessage } from '../utils/problemMessage.ts';

export interface AccountProfile {
  interests: string[];
}

function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

async function response<T>(res: Response): Promise<T> {
  if (res.ok) return res.json() as Promise<T>;
  const body = (await res.json().catch(() => ({}))) as { detail?: string };
  throw new Error(problemMessage(res.status, body.detail));
}

export async function getProfile(token: string): Promise<AccountProfile> {
  return response<AccountProfile>(
    await fetch('/profile', { headers: bearer(token) }),
  );
}

export async function updateProfile(
  token: string,
  interests: string[],
): Promise<AccountProfile> {
  return response<AccountProfile>(
    await fetch('/profile', {
      method: 'PATCH',
      headers: { ...bearer(token), 'Content-Type': 'application/json' },
      body: JSON.stringify({ interests }),
    }),
  );
}
