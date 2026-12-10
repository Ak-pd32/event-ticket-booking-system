import { z } from 'zod';
import { AppError } from './errors.js';

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue?.path.join('.') || 'request';
    throw new AppError(400, 'VALIDATION_ERROR', `${path}: ${issue?.message ?? 'Invalid value.'}`);
  }
  return result.data;
}

export const idSchema = z.string().uuid();

export function isDatabaseError(error: unknown, code: string, constraint?: string) {
  return (
    !!error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === code &&
    (!constraint || ('constraint' in error && error.constraint === constraint))
  );
}
