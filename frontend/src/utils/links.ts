export function inviteUrl(groupId: string, inviteToken: string) {
  return `${window.location.origin}/?group=${encodeURIComponent(groupId)}&token=${encodeURIComponent(inviteToken)}`;
}

export function planUrl(groupId: string, planId: string) {
  return `${window.location.origin}/?group=${encodeURIComponent(groupId)}&plan=${encodeURIComponent(planId)}`;
}

/** Read the group and token out of a pasted invite link. */
export function parseInviteLink(value: string) {
  try {
    const url = new URL(value.trim(), window.location.origin);
    const groupId = url.searchParams.get('group');
    const token = url.searchParams.get('token');
    return groupId && token ? { groupId, token } : null;
  } catch {
    return null;
  }
}
