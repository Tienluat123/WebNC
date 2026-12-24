export const companionIds = [1, 2, 3, 4].map(
  (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
);
export const companionPrivateText =
  'Synthetic private display name private@example.invalid';

/** Deliberately includes private metadata so projection tests can detect leaks. */
export function companionFixture() {
  const states = new Map(
    ['a', 'b', 'c', 'd'].map((letter, index) => [
      `synthetic-user-${letter}`,
      {
        id: companionIds[index],
        enabled: letter !== 'c',
        interests:
          /** @type {import('../../src/companions/types.ts').Interest[]} */ (
            index === 3 ? ['parks'] : ['museum']
          ),
        userId: `synthetic-user-${letter}`,
        email: companionPrivateText,
        name: companionPrivateText,
        privateAccountInterests: [companionPrivateText],
      },
    ]),
  );
  const blocks = new Set(),
    reports = new Map();
  const key = (a, b) => `${a}|${b}`;
  const visible = (actor, target) =>
    states.get(actor)?.enabled &&
    target.enabled &&
    actor !== target.userId &&
    !blocks.has(key(actor, target.userId)) &&
    !blocks.has(key(target.userId, actor)) &&
    !reports.has(key(actor, target.userId));
  return {
    states,
    blocks,
    reports,
    async getSelf(userId) {
      return structuredClone(states.get(userId) ?? null);
    },
    async saveSelf(userId, preference) {
      const row = states.get(userId);
      Object.assign(row, structuredClone(preference));
      return structuredClone(row);
    },
    async listVisible(userId, limit) {
      return structuredClone(
        [...states.values()]
          .filter((row) => visible(userId, row))
          .slice(0, limit),
      );
    },
    async restrict(userId, publicId, kind, reason) {
      const target = [...states.values()].find((row) => row.id === publicId);
      if (
        !states.get(userId)?.enabled ||
        !target?.enabled ||
        userId === target.userId
      )
        return false;
      const relation = key(userId, target.userId);
      if (
        (kind === 'block' && blocks.has(relation)) ||
        (kind === 'report' && reports.has(relation))
      )
        return true;
      if (!visible(userId, target)) return false;
      if (kind === 'block') blocks.add(relation);
      else reports.set(relation, reason);
      return true;
    },
  };
}
