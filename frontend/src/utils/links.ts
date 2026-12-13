export function inviteUrl(groupId: string, inviteToken: string) {
  return `${window.location.origin}/?group=${encodeURIComponent(groupId)}&token=${encodeURIComponent(inviteToken)}`;
}

export function planUrl(groupId: string, planId: string) {
  return `${window.location.origin}/?group=${encodeURIComponent(groupId)}&plan=${encodeURIComponent(planId)}`;
}
