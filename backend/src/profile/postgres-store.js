import { databaseUnavailable } from '../database.js';

export function createPostgresProfilesStore(pool) {
  return {
    async getRole(userId) {
      try {
        const { rows } = await pool.query(
          'SELECT role FROM public.profiles WHERE user_id = $1',
          [userId],
        );
        return rows.length ? rows[0].role : 'member';
      } catch {
        throw databaseUnavailable();
      }
    },
    async getInterests(userId) {
      try {
        const { rows } = await pool.query(
          'SELECT interests FROM public.profiles WHERE user_id = $1',
          [userId],
        );
        return rows[0]?.interests ?? [];
      } catch {
        throw databaseUnavailable();
      }
    },
    async updateInterests(userId, interests) {
      try {
        const { rows } = await pool.query(
          `INSERT INTO public.profiles (user_id, interests) VALUES ($1, $2)
           ON CONFLICT (user_id) DO UPDATE SET interests = EXCLUDED.interests
           RETURNING interests`,
          [userId, interests],
        );
        return rows[0].interests;
      } catch {
        throw databaseUnavailable();
      }
    },
  };
}
