import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { writeFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { migrate, repositoryRoot, startLocalPostgres } from './database.js';
import { startServer } from '../apps/api/src/server.js';

const postgres = await startLocalPostgres(false);
const connectionFile = resolve(repositoryRoot, '.local/development-connection.json');
try {
  await migrate(postgres.url);
  process.env.DATABASE_URL = postgres.url;
  process.env.JWT_SECRET ??= randomBytes(32).toString('hex');
  process.env.APP_ORIGIN ??= 'http://localhost:5173';
  const stopApi = await startServer();
  writeFileSync(connectionFile, JSON.stringify({ url: postgres.url }));
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    await stopApi();
    await postgres.stop();
    rmSync(connectionFile, { force: true });
  };
  process.once('SIGINT', () => void stop());
  process.once('SIGTERM', () => void stop());
  console.log('Local PostgreSQL data persists under .local/development. Press Ctrl+C to stop.');
} catch (error) {
  await postgres.stop();
  rmSync(connectionFile, { force: true });
  throw error;
}
