import { describe, expect, inject, it } from 'vitest';
import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { createUser, login, PASSWORD, testContext } from '../helpers.js';
import request from 'supertest';
import { repositoryRoot } from '../../../../scripts/database.js';

const context = testContext();
function provision(email: string, password: string) {
  return new Promise<{ code: number; output: string }>((accept) => {
    execFile(
      process.execPath,
      [resolve(repositoryRoot, 'node_modules/tsx/dist/cli.mjs'), 'scripts/create-admin.ts'],
      {
        cwd: repositoryRoot,
        timeout: 10_000,
        env: {
          ...process.env,
          DATABASE_URL: inject('databaseUrl'),
          ADMIN_EMAIL: email,
          ADMIN_PASSWORD: password,
        },
      },
      (error, stdout, stderr) => accept({ code: error ? 1 : 0, output: stdout + stderr }),
    );
  });
}

describe('controlled administrator setup', () => {
  it('creates an administrator explicitly without printing its password or hash', async () => {
    const result = await provision('ADMIN@example.test', PASSWORD);
    expect(result.code).toBe(0);
    expect(result.output).not.toContain(PASSWORD);
    expect(result.output).not.toContain('$argon2');
    const user = (
      await context.db.query("SELECT email,role FROM users WHERE email='admin@example.test'")
    ).rows[0];
    expect(user).toEqual({ email: 'admin@example.test', role: 'admin' });
    const cookie = await login(context.app, 'admin@example.test');
    const session = await request(context.app).get('/api/auth/me').set('Cookie', cookie);
    expect(session.body.data.role).toBe('admin');
  });

  it('rejects invalid setup inputs without creating a user', async () => {
    const result = await provision('', 'short');
    expect(result.code).toBe(1);
    expect(result.output).toContain('VALIDATION_ERROR');
    expect((await context.db.query('SELECT count(*) FROM users')).rows[0].count).toBe('0');
  });

  it('never silently promotes or resets an existing user', async () => {
    const user = await createUser(context.db);
    const before = (
      await context.db.query('SELECT role,password_hash FROM users WHERE id=$1', [user.id])
    ).rows[0];
    const result = await provision(user.email, 'another valid long password');
    expect(result.code).toBe(1);
    expect(result.output).toContain('EMAIL_EXISTS');
    const after = (
      await context.db.query('SELECT role,password_hash FROM users WHERE id=$1', [user.id])
    ).rows[0];
    expect(after).toEqual(before);
  });
});
