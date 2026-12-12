import { describe, expect, it } from 'vitest';
import { money, total } from '../src/lib/format';
describe('Exact money display', () => {
  it('multiplies decimal prices without floating point rounding', () => {
    expect(total('100.10', 3)).toBe('300.30');
    expect(total('0.01', 2147483647)).toBe('21474836.47');
  });
  it('preserves cents above JavaScript safe integer precision', () => {
    expect(money('2147483647000000.01')).toContain('.01');
  });
});
