import { Pool, type PoolClient } from 'pg';

export function createPool(connectionString: string) {
  const pool = new Pool({
    connectionString,
    max: 20,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 10_000,
  });
  // Idle connection errors are emitted outside request promises; leaving them
  // unhandled crashes Node and can dump connection internals into the logs.
  pool.on('error', () => {
    console.error('An idle PostgreSQL connection was lost; the pool will reconnect.');
  });
  return pool;
}

export async function inTransaction<T>(db: Pool, work: (client: PoolClient) => Promise<T>) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
