import type { PlacePreview } from '../api/places';

export function inviteUrl(groupId: string, inviteToken: string) {
  return `${window.location.origin}/?group=${encodeURIComponent(groupId)}&token=${encodeURIComponent(inviteToken)}`;
}

export function planUrl(groupId: string, planId: string) {
  return `${window.location.origin}/?group=${encodeURIComponent(groupId)}&plan=${encodeURIComponent(planId)}`;
}

function toSearch(params: URLSearchParams) {
  const search = params.toString();
  return search ? `?${search}` : '';
}

/** The page address with this plan open; a reload then opens it again. */
export function withPlan(search: string, groupId: string, planId: string) {
  const params = new URLSearchParams(search);
  params.set('group', groupId);
  params.set('plan', planId);
  params.delete('token');
  return toSearch(params);
}

/** The page address once the plan is left. An invitation link is kept. */
export function withoutPlan(search: string) {
  const params = new URLSearchParams(search);
  if (!params.has('plan')) return search;
  params.delete('group');
  params.delete('plan');
  return toSearch(params);
}

const TABS = ['places', 'groups', 'planner', 'posts', 'observability'] as const;
export type AppTab = (typeof TABS)[number];

/** A reload stays on the tab in use; otherwise the link picks the tab. */
export function startTab(
  link: URLSearchParams,
  stored: string | null,
  reloaded: boolean,
): AppTab {
  const last = TABS.find((tab) => tab === stored);
  if (reloaded && last) return last;
  if (link.get('view') === 'observability') return 'observability';
  if (link.get('plan')) return 'planner';
  if (link.get('token')) return 'groups';
  return last === 'groups' || last === 'posts' ? last : 'places';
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

/** Google Maps directions; rough coordinates give way to the address. */
export function directionsUrl(
  place: Pick<PlacePreview, 'name' | 'address' | 'location'>,
) {
  const { name, address, location } = place;
  const destination =
    location && (location.precision === 'poi' || !address)
      ? `${location.latitude},${location.longitude}`
      : address && `${name}, ${address}`;
  if (!destination) return null;
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', destination })}`;
}
