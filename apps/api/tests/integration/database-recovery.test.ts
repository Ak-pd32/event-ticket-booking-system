import { describe, expect, inject, it, vi } from 'vitest';
import { once } from 'node:events';
import request from 'supertest';
import { createPool } from '../../src/shared/database.js';
import { foundationApp, testContext } from '../helpers.js';

const context = testContext();

describe('database outage recovery', () => {
  it('discards a terminated idle connection and serves readiness through a new one', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const recovering = createPool(inject('databaseUrl'));
    try {
      const before = await recovering.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      const notification = once(recovering, 'error', { signal: AbortSignal.timeout(2_000) });
      await context.db.query('SELECT pg_terminate_backend($1)', [before.rows[0]!.pid]);
      await notification;
      const ready = await request(foundationApp({ db: recovering })).get('/api/ready');
      expect(ready.status).toBe(200);
      const after = await recovering.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
      expect(after.rows[0]!.pid).not.toBe(before.rows[0]!.pid);
      expect(log).toHaveBeenCalledWith(
        'An idle PostgreSQL connection was lost; the pool will reconnect.',
      );
    } finally {
      await recovering.end();
      log.mockRestore();
    }
  });
});
