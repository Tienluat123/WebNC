import { transaction, databaseUnavailable } from '../database.js';

/** The draft revision and unique saved plan are committed together.
 * @param {ReturnType<typeof import('../database.js').createDatabase>} pool
 * @returns {import('./types.ts').PlansStore} */
export function createPostgresPlansStore(pool) {
  return {
    async create(record) {
      try {
        const { rows } = await pool.query(
          `INSERT INTO public.plan_drafts
          (id, group_id, creator_id, revision, status, record_json)
          VALUES ($1,$2,$3,$4,$5,$6::jsonb) RETURNING record_json`,
          [
            record.id,
            record.groupId,
            record.creatorId,
            record.revision,
            record.status,
            JSON.stringify(record),
          ],
        );
        return rows[0].record_json;
      } catch {
        throw databaseUnavailable();
      }
    },
    async get(id) {
      try {
        const { rows } = await pool.query(
          'SELECT record_json FROM public.plan_drafts WHERE id=$1',
          [id],
        );
        return rows[0]?.record_json ?? null;
      } catch {
        throw databaseUnavailable();
      }
    },
    async listSaved(groupId) {
      try {
        const { rows } = await pool.query(
          `SELECT record_json FROM public.plan_drafts
          WHERE group_id=$1 AND status='saved'
          ORDER BY record_json->>'savedAt' DESC, id`,
          [groupId],
        );
        return rows.map((row) => row.record_json);
      } catch {
        throw databaseUnavailable();
      }
    },
    updateSaved(record, expectedRevision) {
      return transaction(pool, async (db) => {
        const changed = await db.query(
          `UPDATE public.plan_drafts SET
          revision=$2, record_json=$3::jsonb
          WHERE id=$1 AND revision=$4 AND group_id=$5 AND status='saved'
          RETURNING record_json`,
          [
            record.id,
            record.revision,
            JSON.stringify(record),
            expectedRevision,
            record.groupId,
          ],
        );
        if (!changed.rowCount) return null;
        await db.query(
          `UPDATE public.plans SET plan_json=$2::jsonb, cost_json=$3::jsonb
          WHERE id=$1 AND group_id=$4`,
          [
            record.id,
            JSON.stringify(record.plan),
            JSON.stringify(record.cost),
            record.groupId,
          ],
        );
        return changed.rows[0].record_json;
      });
    },
    compareAndSwap(record, expectedRevision) {
      return transaction(pool, async (db) => {
        const changed = await db.query(
          `UPDATE public.plan_drafts SET
          revision=$2, status=$3, record_json=$4::jsonb
          WHERE id=$1 AND revision=$5 AND creator_id=$6 AND group_id=$7 AND status <> 'saved'
          RETURNING record_json`,
          [
            record.id,
            record.revision,
            record.status,
            JSON.stringify(record),
            expectedRevision,
            record.creatorId,
            record.groupId,
          ],
        );
        if (!changed.rowCount) return null;
        if (record.status === 'saved') {
          await db.query(
            `INSERT INTO public.plans (id,group_id,creator_id,plan_json,cost_json,status,created_at,saved_at)
            VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,'saved',$6,$7)`,
            [
              record.id,
              record.groupId,
              record.creatorId,
              JSON.stringify(record.plan),
              JSON.stringify(record.cost),
              record.createdAt,
              record.savedAt,
            ],
          );
        }
        return changed.rows[0].record_json;
      });
    },
  };
}
