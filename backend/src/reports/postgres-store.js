import { transaction, databaseUnavailable } from '../database.js';
import { appendEvent } from '../observability/postgres-store.js';

/** @param {ReturnType<typeof import('../database.js').createDatabase>} pool
 * @returns {import('./types.ts').ReportStore} */
export function createReportStore(pool) {
  async function rows(sql, id) {
    try {
      return (await pool.query(sql, [id])).rows;
    } catch {
      throw databaseUnavailable();
    }
  }
  return {
    async insert(r, event) {
      await transaction(pool, async (db) => {
        await db.query(
          `INSERT INTO public.problem_reports
    (id,plan_id,run_id,day_index,stop_index,place_id,kind,note,reporter_id,created_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            r.id,
            r.planId,
            r.runId,
            r.dayIndex,
            r.stopIndex,
            r.placeId,
            r.kind,
            r.note,
            r.reporterId,
            r.createdAt,
          ],
        );
        await appendEvent(db, event);
      });
    },
    list: (planId) =>
      rows(
        `SELECT id,run_id AS "runId",day_index AS "dayIndex",stop_index AS "stopIndex",
    place_id AS "placeId",kind,note,created_at AS "createdAt"
    FROM public.problem_reports WHERE plan_id=$1 ORDER BY created_at DESC,id`,
        planId,
      ),
    trace: (runId) =>
      rows(
        `SELECT run_id AS "runId",time,level,service,event,metrics
    FROM public.run_events WHERE run_id=$1 ORDER BY id`,
        runId,
      ),
  };
}
