import 'dotenv/config';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { createPool } from './shared/database.js';
import { loadConfig } from './shared/config.js';

export async function startServer() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required.');
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT is invalid.');
  const db = createPool(databaseUrl);
  const app = createApp({ db, config: loadConfig() });
  const server = app.listen(port, '127.0.0.1');
  await new Promise<void>((accept, reject) => {
    server.once('listening', accept);
    server.once('error', reject);
  });
  console.log(`API listening on http://127.0.0.1:${port}`);
  return async () => {
    await new Promise<void>((accept, reject) =>
      server.close((error) => (error ? reject(error) : accept())),
    );
    await db.end();
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const shutdown = await startServer();
  const stop = () => void shutdown().catch((error: unknown) => console.error(error));
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
