import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../../src/shared/config.js';
import { money, priceSchema } from '../../src/shared/money.js';

afterEach(() => vi.unstubAllEnvs());

describe('configuration and exact money safeguards', () => {
  it('rejects the documented placeholder signing secret', () => {
    vi.stubEnv('JWT_SECRET', 'replace-with-a-random-secret-at-least-32-characters');
    vi.stubEnv('APP_ORIGIN', 'http://localhost:5173');
    expect(() => loadConfig()).toThrow(/JWT_SECRET/);
  });

  it('requires HTTPS in production', () => {
    vi.stubEnv('JWT_SECRET', 'a-real-test-secret-at-least-thirty-two-characters');
    vi.stubEnv('APP_ORIGIN', 'http://localhost:5173');
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => loadConfig()).toThrow(/HTTPS/);
  });

  it.each([
    ['0', 0n],
    ['0.01', 1n],
    ['100.1', 10010n],
    ['1000000.00', 100000000n],
  ] as const)('parses decimal %s exactly', (value, expected) =>
    expect(priceSchema.parse(value)).toBe(expected),
  );

  it('serializes totals beyond the floating-point safe-integer range exactly', () => {
    expect(money(214748364700000000n)).toBe('2147483647000000.00');
  });
});
