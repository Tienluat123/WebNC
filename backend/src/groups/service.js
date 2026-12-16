import { randomUUID } from 'node:crypto';
import { Problem } from '../errors.js';

// --- Store ---

/**
 * Creates an in-memory groups store.
 * @param {{ generateId?: () => string, generateToken?: () => string, generateRef?: (groupId: string, index: number) => string }} [options]
 */
export function createInMemoryGroupsStore(options = {}) {
  const {
    generateId = randomUUID,
    generateToken = randomUUID,
    generateRef = (_groupId, index) => `member-${index + 1}`,
  } = options;

  /** @type {Map<string, { id: string, totalBudgetVnd: number, inviteToken: string, members: Array<{ userId: string, memberRef: string, capVnd: number, joinedAt: number, interests?: string[] }> }>} */
  const byId = new Map();
  /** @type {Map<string, string>} inviteToken → groupId */
  const byToken = new Map();

  return {
    createGroup({ totalBudgetVnd, userId, capVnd }) {
      const id = generateId();
      const inviteToken = generateToken();
      const memberRef = generateRef(id, 0);
      const group = {
        id,
        totalBudgetVnd,
        inviteToken,
        members: [{ userId, memberRef, capVnd, joinedAt: Date.now() }],
      };
      byId.set(id, group);
      byToken.set(inviteToken, id);
      return group;
    },
    findGroupById(groupId) {
      return byId.get(groupId) ?? null;
    },
    findGroupByInviteToken(inviteToken) {
      const groupId = byToken.get(inviteToken);
      return groupId ? (byId.get(groupId) ?? null) : null;
    },
    listGroupsForUser(userId) {
      return [...byId.values()].filter((group) =>
        group.members.some((m) => m.userId === userId),
      );
    },
    addMember(groupId, { userId, capVnd }) {
      const group = byId.get(groupId);
      if (!group) return null;
      const memberRef = generateRef(groupId, group.members.length);
      group.members.push({ userId, memberRef, capVnd, joinedAt: Date.now() });
      return group;
    },
    updateCap(groupId, userId, capVnd) {
      const group = byId.get(groupId);
      if (!group) return null;
      const member = group.members.find((m) => m.userId === userId);
      if (!member) return null;
      member.capVnd = capVnd;
      return group;
    },
    updateInterests(groupId, userId, interests) {
      const group = byId.get(groupId);
      const member = group?.members.find((m) => m.userId === userId);
      if (!member) return null;
      member.interests = interests;
      return group;
    },
  };
}

// --- Seed helper for tests ---

/**
 * Seeds the store with the synthetic mock group so contract tests can target it.
 * Returns the seeded store.
 * @param {ReturnType<typeof createInMemoryGroupsStore>} store
 */
export function seedMockGroup(store) {
  const group = store.createGroup({
    totalBudgetVnd: 300000,
    userId: 'synthetic-user-1',
    capVnd: 50000,
  });
  store.addMember(group.id, { userId: 'synthetic-user-2', capVnd: 70000 });
  store.addMember(group.id, { userId: 'synthetic-user-3', capVnd: 90000 });
  store.addMember(group.id, { userId: 'synthetic-user-4', capVnd: 100000 });
  return { store, group };
}

// --- View projection ---

function toGroupView(group, userId) {
  const self = group.members.find((m) => m.userId === userId);
  return {
    selfMemberRef: self?.memberRef,
    // Only the member's own interests: the others' stay private.
    selfInterests: self?.interests ?? [],
    id: group.id,
    totalBudgetVnd: group.totalBudgetVnd,
    inviteToken: group.inviteToken,
    members: group.members
      .slice()
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map(({ memberRef, capVnd }) => ({ memberRef, capVnd })),
  };
}

// --- Validation helpers ---

function requireNonNegativeInt(value, field) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 2147483647) {
    throw new Problem(
      400,
      'validation',
      'Invalid request',
      '1 field is invalid.',
      [{ field, detail: 'must be a non-negative integer' }],
    );
  }
}

const MAX_INTERESTS = 10;
const MAX_INTEREST_LENGTH = 200; // the agent's profile schema allows no more

/** @param {unknown} value @returns {string[]} */
function parseInterests(value) {
  const list = Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : ''))
    : [];
  const valid =
    Array.isArray(value) &&
    list.length <= MAX_INTERESTS &&
    list.every(
      (item) =>
        item.length > 0 &&
        item.length <= MAX_INTEREST_LENGTH &&
        !/\p{Cc}/u.test(item) &&
        // Interests go to the model, and email addresses never do.
        !/[^\s@]@[^\s@]+\.[^\s@]/.test(item),
    );
  if (!valid)
    throw new Problem(
      400,
      'validation',
      'Invalid request',
      '1 field is invalid.',
      [
        {
          field: 'interests',
          detail: `must be at most ${MAX_INTERESTS} strings of 1 to ${MAX_INTEREST_LENGTH} characters, on one line and without an email address`,
        },
      ],
    );
  return list;
}

// --- Service factory ---

/**
 * @param {{ store: ReturnType<typeof createInMemoryGroupsStore> | ReturnType<typeof import('./postgres-store.js').createPostgresGroupsStore> }} options
 */
export function createGroupsService({ store }) {
  async function createGroup({ userId, totalBudgetVnd, capVnd }) {
    requireNonNegativeInt(totalBudgetVnd, 'totalBudgetVnd');
    requireNonNegativeInt(capVnd, 'capVnd');
    const group = await store.createGroup({ totalBudgetVnd, userId, capVnd });
    return toGroupView(group, userId);
  }

  async function listGroups({ userId }) {
    const groups = await store.listGroupsForUser(userId);
    return { groups: groups.map((group) => toGroupView(group, userId)) };
  }

  async function getGroup({ userId, groupId }) {
    const group = await store.findGroupById(groupId);
    if (!group)
      throw new Problem(
        404,
        'not-found',
        'Not found',
        `No group with id '${groupId}' exists.`,
      );
    if (!group.members.some((m) => m.userId === userId))
      throw new Problem(
        403,
        'forbidden',
        'Forbidden',
        'You are not a member of this group.',
      );
    return toGroupView(group, userId);
  }

  async function joinGroup({ userId, groupId, inviteToken }) {
    if (typeof inviteToken !== 'string' || !inviteToken)
      throw new Problem(
        400,
        'validation',
        'Invalid request',
        '1 field is invalid.',
        [{ field: 'inviteToken', detail: 'must be a non-empty string' }],
      );
    const group = await store.findGroupByInviteToken(inviteToken);
    if (!group || group.id !== groupId)
      throw new Problem(
        404,
        'not-found',
        'Not found',
        'The invite token is invalid or has expired.',
      );
    if (group.members.some((m) => m.userId === userId))
      throw new Problem(
        409,
        'conflict',
        'Conflict',
        'You are already a member of this group.',
      );
    const updated = await store.addMember(group.id, { userId, capVnd: 0 });
    return toGroupView(updated, userId);
  }

  async function updateCap({ requesterId, groupId, targetUserId, capVnd }) {
    if (requesterId !== targetUserId)
      throw new Problem(
        403,
        'forbidden',
        'Forbidden',
        'You may only update your own spending cap.',
      );
    requireNonNegativeInt(capVnd, 'capVnd');
    const group = await store.findGroupById(groupId);
    if (!group)
      throw new Problem(
        404,
        'not-found',
        'Not found',
        `No group with id '${groupId}' exists.`,
      );
    if (!group.members.some((m) => m.userId === requesterId))
      throw new Problem(
        403,
        'forbidden',
        'Forbidden',
        'You are not a member of this group.',
      );
    const updated = await store.updateCap(groupId, requesterId, capVnd);
    return {
      capVnd: updated.members.find((m) => m.userId === requesterId).capVnd,
    };
  }

  async function updateInterests({
    requesterId,
    groupId,
    targetUserId,
    interests,
  }) {
    if (requesterId !== targetUserId)
      throw new Problem(
        403,
        'forbidden',
        'Forbidden',
        'You may only update your own interests.',
      );
    const list = parseInterests(interests);
    await getGroup({ userId: requesterId, groupId }); // 404, or 403 for outsiders
    const updated = await store.updateInterests(groupId, requesterId, list);
    return { interests: toGroupView(updated, requesterId).selfInterests };
  }

  return {
    createGroup,
    listGroups,
    getGroup,
    joinGroup,
    updateCap,
    updateInterests,
  };
}
