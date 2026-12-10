import { z } from 'zod';

export const MAX_PRICE_MINOR = 100_000_000n;

function decimalToMinor(value: string) {
  const [whole = '0', fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

export const priceSchema = z
  .string()
  .regex(
    /^(0|[1-9]\d{0,6})(\.\d{1,2})?$/,
    'Use a nonnegative decimal price with at most two decimals.',
  )
  .transform(decimalToMinor)
  .refine((value) => value <= MAX_PRICE_MINOR, 'Price cannot exceed 1000000.00.');

export function money(minor: string | bigint) {
  const value = BigInt(minor);
  return `${value / 100n}.${(value % 100n).toString().padStart(2, '0')}`;
}
