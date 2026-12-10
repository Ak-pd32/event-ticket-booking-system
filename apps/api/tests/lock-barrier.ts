import { setTimeout as delay } from 'node:timers/promises';
import type { Pool } from 'pg';
import type { Response } from 'supertest';

export async function queuedOnEvent(
  db: Pool,
  eventId: string,
  operations: Array<() => Promise<Response>>,
  beforeRelease: () => void = () => undefined,
) {
  const blocker = await db.connect();
  let transactionOpen = false;
  let running: Promise<Response>[] = [];
  try {
    await blocker.query('BEGIN');
    transactionOpen = true;
    await blocker.query('SELECT id FROM events WHERE id=$1 FOR UPDATE', [eventId]);
    running = operations.map((operation) => operation());
    const deadline = performance.now() + 5_000;
    while (true) {
      const result = await db.query<{ waiting: number }>(
        `SELECT count(*)::integer AS waiting FROM pg_stat_activity
          WHERE datname=current_database() AND wait_event_type='Lock'`,
      );
      if (result.rows[0]!.waiting >= operations.length) break;
      if (performance.now() > deadline) {
        throw new Error(
          `Expected ${operations.length} real database lock waiters; observed ${result.rows[0]!.waiting}.`,
        );
      }
      // Poll an observed database condition; this is synchronization, not a guessed race delay.
      await delay(10);
    }
    beforeRelease();
    await blocker.query('COMMIT');
    transactionOpen = false;
    return await Promise.all(running);
  } finally {
    if (transactionOpen) await blocker.query('ROLLBACK');
    blocker.release();
    await Promise.allSettled(running);
  }
}
