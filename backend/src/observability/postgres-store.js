import { databaseUnavailable } from '../database.js';

/** @param {ReturnType<typeof import('../database.js').createDatabase>} pool
 * @returns {import('./types.ts').RunEventsStore} */
export function createPostgresRunEventsStore(pool) {
  return {
    async create(run) {
      try {
        await pool.query(
          `INSERT INTO public.planner_runs (id,creator_id,group_id,mode,created_at) VALUES ($1,$2,$3,$4,$5)`,
          [run.id, run.creatorId, run.groupId, run.mode, run.createdAt],
        );
      } catch {
        throw databaseUnavailable();
      }
    },
    async get(id) {
      try {
        const { rows } = await pool.query(
          `SELECT id, creator_id AS "creatorId", group_id AS "groupId", mode,
          to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "createdAt"
          FROM public.planner_runs WHERE id=$1`,
          [id],
        );
        return rows[0] ?? null;
      } catch {
        throw databaseUnavailable();
      }
    },
    async append(entry) {
      try {
        await appendEvent(pool, entry);
      } catch {
        throw databaseUnavailable();
      }
    },
  };
}

export async function appendEvent(db, entry) {
  await db.query(
    `INSERT INTO public.run_events (run_id,time,level,service,event,metrics) VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
    [
      entry.runId,
      entry.time,
      entry.level,
      entry.service,
      entry.event,
      JSON.stringify(entry.metrics),
    ],
  );
}
