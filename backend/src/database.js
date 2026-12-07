import pg from 'pg';
import { Problem } from './errors.js';

/** Create the backend-only PostgreSQL pool; credentials never enter HTTP errors.
 * @param {string} connectionString */
export function createDatabase(connectionString) {
  const pool = new pg.Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 8000,
  });
  pool.on('error', () => console.error('Database connection unavailable.'));
  return pool;
}

export const databaseUnavailable = () =>
  new Problem(
    503,
    'unavailable',
    'Unavailable',
    'The database is unavailable.',
  );

/** All transaction statements use one checked-out connection.
 * @param {ReturnType<typeof createDatabase>} pool
 * @param {(client: any) => Promise<any>} operation */
export async function transaction(pool, operation) {
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    throw error instanceof Problem ? error : databaseUnavailable();
  } finally {
    client?.release();
  }
}
