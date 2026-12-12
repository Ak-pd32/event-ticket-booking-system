import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { hash } from '@node-rs/argon2';
import { createServer as createViteServer } from 'vite';
import { createApp } from '../apps/api/src/app.js';
import { passwordOptions } from '../apps/api/src/auth/service.js';
import { createPool } from '../apps/api/src/shared/database.js';
import { priceSchema } from '../apps/api/src/shared/money.js';
import { assertTestDatabase, migrate, repositoryRoot, startLocalPostgres } from './database.js';

// This launcher is exclusively for disposable browser tests and local review.
const external = process.env.TEST_DATABASE_URL;
if (external) assertTestDatabase(external);
const postgres = external ? undefined : await startLocalPostgres(true);
const url = external ?? postgres!.url;
const db = createPool(url);
const origin = 'http://127.0.0.1:4173';
let closeTransports = async () => {};
try {
  await migrate(url);
  await db.query('TRUNCATE bookings, events, users CASCADE');
  await db.query("INSERT INTO users(email,password_hash,role) VALUES($1,$2,'admin')", [
    'admin@passage.test',
    await hash('a memorable browser test passphrase', passwordOptions),
  ]);
  const app = createApp({
    db,
    config: { jwtSecret: randomBytes(32).toString('hex'), appOrigin: origin, production: false },
  });
  const api = app.listen(0, '127.0.0.1');
  const closeApi = () =>
    new Promise<void>((accept, reject) => api.close((error) => (error ? reject(error) : accept())));
  closeTransports = closeApi;
  await new Promise<void>((accept, reject) => {
    api.once('listening', accept);
    api.once('error', reject);
  });
  const address = api.address();
  if (!address || typeof address === 'string') throw new Error('No API address.');
  const vite = await createViteServer({
    root: resolve(repositoryRoot, 'apps/web'),
    configFile: resolve(repositoryRoot, 'apps/web/vite.config.ts'),
    server: {
      host: '127.0.0.1',
      port: 4173,
      strictPort: true,
      proxy: { '/api': { target: `http://127.0.0.1:${address.port}`, changeOrigin: false } },
    },
  });
  closeTransports = async () => {
    await vite.close();
    await closeApi();
  };
  await vite.listen();
  const names = [
    [
      'BUILD-TOGETHER',
      'Build Together Summit',
      'City Convention Centre',
      'conference',
      '1200.00',
      86,
    ],
    ['AFTER-HOURS', 'After Hours Jazz', 'The Courtyard', 'music', '750.00', 24],
    ['CLAY-STORIES', 'Clay & Coffee', 'Studio Eight', 'workshop', '950.00', 12],
    ['MORNING-MILES', 'Morning Miles Club', 'Riverside Park', 'community', '0.00', 40],
    ['DESIGN-FORWARD', 'Design Forward', 'The Foundry', 'design', '1500.00', 0],
    ['OPEN-MIC', 'Small Stage, Big Stories', 'The Reading Room', 'arts', '450.00', 18],
  ] as const;
  for (const [index, [code, name, venue, category, price, seats]] of names.entries()) {
    const date = new Date();
    date.setDate(date.getDate() + 7 + index * 3);
    date.setHours(18, 30, 0, 0);
    await db.query(
      'INSERT INTO events(event_code,name,venue,category,starts_at,ticket_price_minor,seats_available,total_seats) VALUES($1,$2,$3,$4,$5,$6,$7,$7)',
      [code, name, venue, category, date, priceSchema.parse(price).toString(), seats],
    );
  }
  let stopping = false;
  async function stop() {
    if (stopping) return;
    stopping = true;
    await closeTransports();
    await db.end();
    await postgres?.stop();
  }
  process.once('SIGINT', () => {
    void stop();
  });
  process.once('SIGTERM', () => {
    void stop();
  });
  console.log(
    `Disposable review app ready at ${origin}. Test-only administrator: admin@passage.test`,
  );
} catch (error) {
  await closeTransports();
  await db.end();
  await postgres?.stop();
  throw error;
}
