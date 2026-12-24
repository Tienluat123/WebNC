import { databaseUnavailable } from '../database.js';

const iso = (column) =>
  `to_char(${column} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;
const runFields = `id::text AS "runId", mode, ${iso('created_at')} AS "openedAt"`;
const eventFields = `id::text, level, ${iso('time')} AS time, service, run_id::text AS "runId", event, metrics`;

/** Read projection deliberately omits private ownership columns.
 * @param {ReturnType<typeof import('../database.js').createDatabase>} pool
 * @returns {import('./dashboard-types.ts').ObservabilityReader} */
export function createPostgresObservabilityReader(pool) {
  async function query(sql, values) {
    try {
      return (await pool.query(sql, values)).rows;
    } catch {
      throw databaseUnavailable();
    }
  }
  return {
    listEvents: ({ start, end, limit }) =>
      query(
        `SELECT ${eventFields} FROM public.run_events WHERE time >= $1 AND time < $2 ORDER BY public.run_events.id LIMIT $3`,
        [start, end, limit],
      ),
    listRuns: ({ limit }) =>
      query(
        `SELECT ${runFields} FROM public.planner_runs ORDER BY created_at DESC, id LIMIT $1`,
        [limit],
      ),
    async getRun(id) {
      return (
        (
          await query(
            `SELECT ${runFields} FROM public.planner_runs WHERE id=$1`,
            [id],
          )
        )[0] ?? null
      );
    },
    listRunEvents: (id, { after = '0', limit }) =>
      query(
        `SELECT ${eventFields} FROM public.run_events WHERE run_id=$1 AND id>$2::bigint ORDER BY public.run_events.id LIMIT $3`,
        [id, after, limit],
      ),
  };
}
