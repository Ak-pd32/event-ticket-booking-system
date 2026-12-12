import { describe, expect, it, vi } from 'vitest';
import { resolve } from 'node:path';
import { createDatabaseStopper } from '../../../../scripts/database-stop.js';

const root = resolve('.local');
const directory = resolve(root, 'tests/disposable');
describe('local database cleanup', () => {
  it('waits for the database to stop, retries transient file locks, and stops only once', async () => {
    const order: string[] = [];
    const stop = vi.fn(async () => {
      order.push('stopped');
    });
    const remove = vi.fn(async () => {
      order.push('removed');
    });
    const cleanup = createDatabaseStopper({ stop }, root, directory, true, remove);
    await Promise.all([cleanup(), cleanup()]);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['stopped', 'removed']);
    expect(remove).toHaveBeenCalledWith(directory, {
      recursive: true,
      force: true,
      maxRetries: 10,
      retryDelay: 100,
    });
  });
  it('never deletes persistent development data', async () => {
    const stop = vi.fn(async () => {});
    const remove = vi.fn(async () => {});
    await createDatabaseStopper({ stop }, root, resolve(root, 'development'), false, remove)();
    expect(stop).toHaveBeenCalledOnce();
    expect(remove).not.toHaveBeenCalled();
  });
  it('rejects a recursive deletion outside the local root or of the root itself', async () => {
    const remove = vi.fn(async () => {});
    for (const target of [resolve(root, '..'), root]) {
      expect(() =>
        createDatabaseStopper({ stop: async () => {} }, root, target, true, remove),
      ).toThrow('inside the local directory');
    }
    expect(remove).not.toHaveBeenCalled();
  });
  it('preserves data when stopping the database fails', async () => {
    const remove = vi.fn(async () => {});
    const cleanup = createDatabaseStopper(
      {
        stop: async () => {
          throw new Error('Database still running.');
        },
      },
      root,
      directory,
      true,
      remove,
    );
    await expect(cleanup()).rejects.toThrow('Database still running.');
    expect(remove).not.toHaveBeenCalled();
  });
});
