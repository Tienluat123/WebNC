export interface MemberView {
  memberRef: string;
  capVnd: number;
}

export interface GroupView {
  id: string;
  totalBudgetVnd: number;
  inviteToken: string;
  selfMemberRef: string;
  selfInterests: string[];
  members: MemberView[];
}

function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function json(body: unknown) {
  return { 'Content-Type': 'application/json', body: JSON.stringify(body) };
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (res.ok) return res.json() as Promise<T>;
  let detail = `${res.status}`;
  try {
    const err = (await res.json()) as { detail?: string; title?: string };
    detail = err.detail ?? err.title ?? detail;
  } catch {
    // ignore
  }
  throw new Error(detail);
}

export async function createGroup(
  token: string,
  body: { totalBudgetVnd: number; capVnd: number },
): Promise<GroupView> {
  const res = await fetch('/groups', {
    method: 'POST',
    headers: { ...bearer(token), ...json(body) },
    body: JSON.stringify(body),
  });
  return handleResponse<GroupView>(res);
}

export async function listGroups(token: string): Promise<GroupView[]> {
  const res = await fetch('/groups', { headers: bearer(token) });
  return (await handleResponse<{ groups: GroupView[] }>(res)).groups;
}

export interface SharedPlan {
  id: string;
  savedAt: string;
  dates: string[];
  stopCount: number;
  totalVnd: number;
}

export async function listSharedPlans(
  token: string,
  groupId: string,
): Promise<SharedPlan[]> {
  const res = await fetch(`/groups/${encodeURIComponent(groupId)}/plans`, {
    headers: bearer(token),
    cache: 'no-store',
  });
  return (await handleResponse<{ plans: SharedPlan[] }>(res)).plans;
}

export async function getGroup(
  token: string,
  groupId: string,
): Promise<GroupView> {
  const res = await fetch(`/groups/${encodeURIComponent(groupId)}`, {
    headers: bearer(token),
  });
  return handleResponse<GroupView>(res);
}

export async function joinGroup(
  token: string,
  groupId: string,
  inviteToken: string,
): Promise<GroupView> {
  const res = await fetch(`/groups/${encodeURIComponent(groupId)}/join`, {
    method: 'POST',
    headers: { ...bearer(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ inviteToken }),
  });
  return handleResponse<GroupView>(res);
}

export async function updateCap(
  token: string,
  groupId: string,
  userId: string,
  capVnd: number,
): Promise<{ capVnd: number }> {
  const res = await fetch(
    `/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(userId)}/cap`,
    {
      method: 'PATCH',
      headers: { ...bearer(token), 'Content-Type': 'application/json' },
      body: JSON.stringify({ capVnd }),
    },
  );
  return handleResponse<{ capVnd: number }>(res);
}

export async function updateInterests(
  token: string,
  groupId: string,
  userId: string,
  interests: string[],
): Promise<{ interests: string[] }> {
  const res = await fetch(
    `/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(userId)}/interests`,
    {
      method: 'PATCH',
      headers: { ...bearer(token), 'Content-Type': 'application/json' },
      body: JSON.stringify({ interests }),
    },
  );
  return handleResponse<{ interests: string[] }>(res);
}
