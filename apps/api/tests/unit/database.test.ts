import { describe, expect, it, vi } from 'vitest';
import { createPool } from '../../src/shared/database.js';

describe('database connection lifecycle', () => {
  it('handles an idle pool error without throwing or logging connection internals', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const pool = createPool('postgresql://example:private-password@127.0.0.1:1/unused');
    try {
      expect(() =>
        pool.emit('error', new Error('connection lost with private-password')),
      ).not.toThrow();
      expect(log).toHaveBeenCalled();
      expect(JSON.stringify(log.mock.calls)).not.toContain('private-password');
    } finally {
      await pool.end();
      log.mockRestore();
    }
  });
});
