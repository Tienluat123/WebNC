import Ajv from 'ajv';
import { databaseUnavailable, transaction } from '../database.js';
import { SLO, sloCheckSchema, sloAlertSchema } from './slo-schemas.js';

const ajv = new Ajv({ allErrors: true, format: 'full' });
const validCheck = ajv.compile(sloCheckSchema);
const validAlert = ajv.compile(sloAlertSchema);

/** @param {ReturnType<typeof import('../database.js').createDatabase>} pool
 * @returns {import('./slo-types.ts').SloStore} */
export function createPostgresSloStore(pool) {
  async function query(sql, values = []) {
    try {
      return await pool.query(sql, values);
    } catch {
      throw databaseUnavailable();
    }
  }
  return {
    async saveCheck(check) {
      if (!validCheck(check) || check.source !== 'run-events')
        throw databaseUnavailable();
      await query(
        `INSERT INTO public.slo_checks (window_end,record) VALUES ($1,$2::jsonb)
         ON CONFLICT (window_end) DO UPDATE SET record=EXCLUDED.record`,
        [check.windowEnd, JSON.stringify(check)],
      );
    },
    async claim(record) {
      if (!validAlert(record) || record.status !== 'pending')
        throw databaseUnavailable();
      return transaction(pool, async (client) => {
        // Serialize the cooldown check and claim across runners/processes.
        await client.query('SELECT pg_advisory_xact_lock(202612240040)');
        if (!record.intentional) {
          const { rowCount } = await client.query(
            `SELECT 1 FROM public.slo_alerts WHERE NOT intentional AND status IN ('pending','sent')
             AND created_at > $1::timestamptz - $2::double precision * interval '1 millisecond' LIMIT 1`,
            [record.createdAt, SLO.cooldownMs],
          );
          if (rowCount) return false;
        }
        const { rowCount } = await client.query(
          `INSERT INTO public.slo_alerts (id,window_end,intentional,created_at,status,record)
           VALUES ($1,$2,$3,$4,'pending',$5::jsonb)
           ON CONFLICT (window_end,intentional) DO NOTHING`,
          [
            record.id,
            record.check.windowEnd,
            record.intentional,
            record.createdAt,
            JSON.stringify(record),
          ],
        );
        return rowCount === 1;
      });
    },
    async update(record) {
      if (!validAlert(record) || record.status === 'pending')
        throw databaseUnavailable();
      const { rowCount } = await query(
        `UPDATE public.slo_alerts SET status=$2,record=$3::jsonb WHERE id=$1 AND status='pending'`,
        [record.id, record.status, JSON.stringify(record)],
      );
      if (rowCount !== 1) throw databaseUnavailable();
    },
    async lastCheck() {
      const { rows } = await query(
        'SELECT record FROM public.slo_checks ORDER BY window_end DESC LIMIT 1',
      );
      const value = rows[0]?.record ?? null;
      if (value !== null && !validCheck(value)) throw databaseUnavailable();
      return value;
    },
    async listAlerts() {
      const { rows } = await query(
        'SELECT record FROM public.slo_alerts ORDER BY created_at DESC,id LIMIT 20',
      );
      if (rows.some(({ record }) => !validAlert(record)))
        throw databaseUnavailable();
      return rows.map(({ record }) => record);
    },
  };
}
