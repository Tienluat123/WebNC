import { databaseUnavailable, transaction } from '../database.js';

/** @param {ReturnType<typeof import('../database.js').createDatabase>} pool
 * @returns {import('./types.ts').CompanionsStore} */
export function createPostgresCompanionsStore(pool) {
  async function query(sql, values) {
    try {
      return await pool.query(sql, values);
    } catch {
      throw databaseUnavailable();
    }
  }
  return {
    async getSelf(userId) {
      return (
        (
          await query(
            'SELECT enabled,interests FROM public.companion_profiles WHERE user_id=$1',
            [userId],
          )
        ).rows[0] ?? null
      );
    },
    async saveSelf(userId, preference) {
      const { rows } = await query(
        `INSERT INTO public.companion_profiles(user_id,enabled,interests) VALUES($1,$2,$3)
         ON CONFLICT(user_id) DO UPDATE SET enabled=EXCLUDED.enabled,interests=EXCLUDED.interests
         RETURNING enabled,interests`,
        [userId, preference.enabled, preference.interests],
      );
      return rows[0];
    },
    async listVisible(userId, limit) {
      return (
        await query(
          `SELECT c.public_id::text AS id,c.interests FROM public.companion_profiles c
         WHERE c.enabled AND c.user_id <> $1
         AND EXISTS(SELECT 1 FROM public.companion_profiles v WHERE v.user_id=$1 AND v.enabled)
         AND NOT EXISTS(SELECT 1 FROM public.companion_blocks b
           WHERE (b.actor_id=$1 AND b.target_id=c.user_id) OR (b.actor_id=c.user_id AND b.target_id=$1))
         AND NOT EXISTS(SELECT 1 FROM public.companion_reports r WHERE r.actor_id=$1 AND r.target_id=c.user_id)
         ORDER BY c.created_at,c.public_id LIMIT $2`,
          [userId, limit],
        )
      ).rows;
    },
    restrict(userId, publicId, kind, reason) {
      return transaction(pool, async (db) => {
        const { rows } = await db.query(
          `SELECT user_id::text,public_id::text,enabled FROM public.companion_profiles
           WHERE user_id=$1 OR public_id=$2 ORDER BY user_id FOR UPDATE`,
          [userId, publicId],
        );
        const actor = rows.find((row) => row.user_id === userId);
        const target = rows.find(
          (row) => row.public_id === publicId.toLowerCase(),
        );
        if (!actor?.enabled || !target?.enabled || target.user_id === userId)
          return false;
        const table =
          kind === 'block' ? 'companion_blocks' : 'companion_reports';
        const own = await db.query(
          `SELECT 1 FROM public.${table} WHERE actor_id=$1 AND target_id=$2`,
          [userId, target.user_id],
        );
        if (own.rowCount) return true;
        const hidden = await db.query(
          `SELECT EXISTS(SELECT 1 FROM public.companion_blocks WHERE (actor_id=$1 AND target_id=$2) OR (actor_id=$2 AND target_id=$1))
           OR EXISTS(SELECT 1 FROM public.companion_reports WHERE actor_id=$1 AND target_id=$2) AS hidden`,
          [userId, target.user_id],
        );
        if (hidden.rows[0].hidden) return false;
        if (kind === 'block')
          await db.query(
            'INSERT INTO public.companion_blocks(actor_id,target_id) VALUES($1,$2) ON CONFLICT DO NOTHING',
            [userId, target.user_id],
          );
        else
          await db.query(
            'INSERT INTO public.companion_reports(actor_id,target_id,reason) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',
            [userId, target.user_id, reason],
          );
        return true;
      });
    },
  };
}
