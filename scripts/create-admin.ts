import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { hash } from '@node-rs/argon2';
import { z } from 'zod';
import { registrationSchema } from '../apps/api/src/auth/schema.js';
import { passwordOptions } from '../apps/api/src/auth/service.js';
import { createPool } from '../apps/api/src/shared/database.js';
import { AppError } from '../apps/api/src/shared/errors.js';
import { isDatabaseError, parse } from '../apps/api/src/shared/validation.js';
import { repositoryRoot } from './database.js';

try {
  const input = parse(registrationSchema, {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  let databaseUrl = process.env.DATABASE_URL;
  if (process.argv.includes('--local')) {
    const connection: unknown = JSON.parse(
      readFileSync(resolve(repositoryRoot, '.local/development-connection.json'), 'utf8'),
    );
    databaseUrl = parse(z.object({ url: z.string().url() }).strict(), connection).url;
  }
  if (!databaseUrl)
    throw new AppError(
      400,
      'CONFIGURATION_ERROR',
      'DATABASE_URL is required, or use --local with the local launcher running.',
    );
  const db = createPool(databaseUrl);
  try {
    const passwordHash = await hash(input.password, passwordOptions);
    const result = await db.query<{ id: string; email: string }>(
      "INSERT INTO users (email,password_hash,role) VALUES ($1,$2,'admin') RETURNING id,email",
      [input.email, passwordHash],
    );
    console.log(`Administrator created: ${result.rows[0]!.email} (${result.rows[0]!.id}).`);
  } finally {
    await db.end();
  }
} catch (error) {
  if (error instanceof AppError) console.error(`${error.code}: ${error.message}`);
  else if (isDatabaseError(error, '23505', 'users_email_key'))
    console.error(
      'EMAIL_EXISTS: An account with this email already exists; no account was changed.',
    );
  else console.error('ADMIN_SETUP_FAILED: Check database availability and setup configuration.');
  process.exitCode = 1;
}
