import { randomUUID } from 'node:crypto';
import { transaction, databaseUnavailable } from '../database.js';
import { Problem } from '../errors.js';

/** Persist groups, opaque member references, caps and interests in PostgreSQL.
 * @param {ReturnType<typeof import('../database.js').createDatabase>} pool */
export function createPostgresGroupsStore(pool) {
  async function readGroup(db, field, value) {
    const { rows } = await db.query(
      `SELECT g.id, g.total_budget_vnd, g.invite_token,
      COALESCE(jsonb_agg(jsonb_build_object(
        'userId', m.user_id, 'memberRef', m.member_ref, 'capVnd', m.cap_vnd,
        'interests', m.interests, 'visitedPlaceIds', m.visited_place_ids,
        'joinedAt', EXTRACT(EPOCH FROM m.joined_at) * 1000
      ) ORDER BY m.joined_at, m.member_ref) FILTER (WHERE m.user_id IS NOT NULL), '[]') AS members
      FROM public.groups g LEFT JOIN public.group_members m ON m.group_id = g.id
      WHERE g.${field} = $1 GROUP BY g.id`,
      [value],
    );
    const row = rows[0];
    return row
      ? {
          id: row.id,
          totalBudgetVnd: row.total_budget_vnd,
          inviteToken: row.invite_token,
          members: row.members,
        }
      : null;
  }
  async function insertMember(db, groupId, userId, capVnd, interests = []) {
    const result = await db.query(
      `INSERT INTO public.group_members (group_id, user_id, member_ref, cap_vnd, interests)
      VALUES ($1, $2, $3, $4, $5) ON CONFLICT (group_id, user_id) DO NOTHING RETURNING user_id`,
      [groupId, userId, `member-${randomUUID()}`, capVnd, interests],
    );
    if (!result.rowCount)
      throw new Problem(
        409,
        'conflict',
        'Conflict',
        'You are already a member of this group.',
      );
  }
  async function find(field, value) {
    if (
      typeof value !== 'string' ||
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)
    )
      return null;
    try {
      return await readGroup(pool, field, value);
    } catch {
      throw databaseUnavailable();
    }
  }
  return {
    createGroup({ totalBudgetVnd, userId, capVnd, interests = [] }) {
      return transaction(pool, async (db) => {
        const { rows } = await db.query(
          'INSERT INTO public.groups (total_budget_vnd) VALUES ($1) RETURNING id',
          [totalBudgetVnd],
        );
        await insertMember(db, rows[0].id, userId, capVnd, interests);
        return readGroup(db, 'id', rows[0].id);
      });
    },
    async listGroupsForUser(userId) {
      try {
        const { rows } = await pool.query(
          `SELECT g.id FROM public.group_members m
          JOIN public.groups g ON g.id = m.group_id
          WHERE m.user_id = $1 ORDER BY m.joined_at DESC, g.id`,
          [userId],
        );
        return await Promise.all(
          rows.map((row) => readGroup(pool, 'id', row.id)),
        );
      } catch {
        throw databaseUnavailable();
      }
    },
    findGroupById: (id) => find('id', id),
    findGroupByInviteToken: (token) => find('invite_token', token),
    addMember(groupId, { userId, capVnd, interests = [] }) {
      return transaction(pool, async (db) => {
        await insertMember(db, groupId, userId, capVnd, interests);
        return readGroup(db, 'id', groupId);
      });
    },
    updateCap(groupId, userId, capVnd) {
      return transaction(pool, async (db) => {
        await db.query(
          'UPDATE public.group_members SET cap_vnd=$3 WHERE group_id=$1 AND user_id=$2',
          [groupId, userId, capVnd],
        );
        return readGroup(db, 'id', groupId);
      });
    },
    updateInterests(groupId, userId, interests) {
      return transaction(pool, async (db) => {
        await db.query(
          'UPDATE public.group_members SET interests=$3 WHERE group_id=$1 AND user_id=$2',
          [groupId, userId, interests],
        );
        return readGroup(db, 'id', groupId);
      });
    },
  };
}
