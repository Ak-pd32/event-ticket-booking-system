import EmbeddedPostgres from 'embedded-postgres';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runner } from 'node-pg-migrate';
import { createDatabaseStopper } from './database-stop.js';

export const repositoryRoot = fileURLToPath(new URL('../', import.meta.url));

export async function migrate(databaseUrl: string) {
  return runner({
    databaseUrl,
    dir: resolve(repositoryRoot, 'apps/api/migrations'),
    direction: 'up',
    ignorePattern: '.*\\.md$',
    migrationsTable: 'pgmigrations',
    log: () => undefined,
  });
}

async function unusedPort() {
  const server = createServer();
  await new Promise<void>((accept, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', accept);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No PostgreSQL port available.');
  await new Promise<void>((accept, reject) =>
    server.close((error) => (error ? reject(error) : accept())),
  );
  return address.port;
}

export async function startLocalPostgres(test: boolean) {
  const localRoot = resolve(repositoryRoot, '.local');
  const databaseDir = resolve(localRoot, test ? `tests/${randomUUID()}` : 'development');
  const withinLocal = relative(localRoot, databaseDir);
  if (withinLocal.startsWith('..') || resolve(localRoot, withinLocal) !== databaseDir) {
    throw new Error('PostgreSQL data must stay inside the repository local directory.');
  }
  mkdirSync(databaseDir, { recursive: true });
  const port = await unusedPort();
  // A development password is local to this ignored cluster; tests use a random password.
  const password = test ? randomBytes(24).toString('hex') : 'local-development-only';
  const logs: string[] = [];
  const postgres = new EmbeddedPostgres({
    databaseDir,
    port,
    user: 'postgres',
    password,
    // Own deletion so Windows file locks get bounded retries and shutdowns
    // cannot race the library's automatic deletion in its process exit hook.
    persistent: true,
    authMethod: 'scram-sha-256',
    createPostgresUser: false,
    initdbFlags: ['--locale=C', '--encoding=UTF8'],
    postgresFlags: ['-h', '127.0.0.1'],
    onLog: (message) => logs.push(String(message)),
    onError: (message) => logs.push(String(message)),
  });
  const stop = createDatabaseStopper(postgres, localRoot, databaseDir, test);
  try {
    if (!existsSync(resolve(databaseDir, 'PG_VERSION'))) await postgres.initialise();
    await postgres.start();
    const database = test ? 'event_booking_test' : 'event_booking';
    const client = postgres.getPgClient('postgres', '127.0.0.1');
    await client.connect();
    try {
      const existing = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [
        database,
      ]);
      if (!existing.rowCount) await postgres.createDatabase(database);
    } finally {
      await client.end();
    }
    return {
      url: `postgresql://postgres:${password}@127.0.0.1:${port}/${database}`,
      stop,
    };
  } catch (error) {
    await stop().catch(() => undefined);
    throw new Error(`Local PostgreSQL could not start: ${logs.slice(-12).join('\n')}`, {
      cause: error,
    });
  }
}

export function assertTestDatabase(databaseUrl: string) {
  const url = new URL(databaseUrl);
  if (!url.pathname.endsWith('_test')) {
    throw new Error('TEST_DATABASE_URL must name a disposable database ending in _test.');
  }
}
