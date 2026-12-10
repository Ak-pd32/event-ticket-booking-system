import { afterAll, beforeAll, beforeEach, inject } from 'vitest';
import { hash } from '@node-rs/argon2';
import request from 'supertest';
import type { Express } from 'express';
import type { Pool } from 'pg';
import { createApp } from '../src/app.js';
import { createPool } from '../src/shared/database.js';

export const ORIGIN = 'http://localhost:5173';
export const PASSWORD = 'correct horse battery staple';
export const NOW = new Date('2030-01-01T00:00:00Z');
export const JWT_SECRET = 'test-only-signing-key-at-least-thirty-two-characters';

export function foundationApp({ db }: { db: Pool }) {
  return createApp({ db, config: { jwtSecret: JWT_SECRET, appOrigin: ORIGIN, production: false } });
}

export function testContext() {
  let db: Pool;
  let app: Express;
  let currentTime = NOW;
  beforeAll(() => {
    db = createPool(inject('databaseUrl'));
  });
  beforeEach(async () => {
    await db.query('TRUNCATE bookings, events, users CASCADE');
    currentTime = NOW;
    app = createApp({
      db,
      config: { jwtSecret: JWT_SECRET, appOrigin: ORIGIN, production: false },
      clock: () => currentTime,
    });
  });
  afterAll(async () => db.end());
  return {
    get db() {
      return db;
    },
    get app() {
      return app;
    },
    setTime(value: Date) {
      currentTime = value;
    },
    get clock() {
      return () => currentTime;
    },
  };
}

export async function createUser(db: Pool, role: 'user' | 'admin' = 'user') {
  const email = `${crypto.randomUUID()}@example.test`;
  const passwordHash = await hash(PASSWORD, { memoryCost: 19_456, timeCost: 2, parallelism: 1 });
  const result = await db.query<{ id: string; email: string; role: 'user' | 'admin' }>(
    'INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id, email, role',
    [email, passwordHash, role],
  );
  return result.rows[0]!;
}

export async function login(app: Express, email: string) {
  const response = await request(app)
    .post('/api/auth/login')
    .set('Origin', ORIGIN)
    .send({ email, password: PASSWORD });
  if (response.status !== 200) throw new Error(`Fixture login failed: ${response.status}`);
  const cookies = response.headers['set-cookie'] as unknown as string[];
  return cookies.map((cookie) => cookie.split(';')[0]).join('; ');
}

export const EVENT = {
  eventCode: 'CONF-001',
  name: 'Engineering Conference',
  venue: 'City Hall',
  category: 'conference',
  startsAt: '2030-02-15T10:00:00Z',
  ticketPrice: '100.10',
  seatsAvailable: 10,
};

export async function createEvent(db: Pool, overrides: Partial<typeof EVENT> = {}) {
  const value = { ...EVENT, ...overrides };
  const result = await db.query<{ id: string }>(
    `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_minor,
      seats_available, total_seats) VALUES ($1,$2,$3,$4,$5,$6,$7,$7) RETURNING id`,
    [
      value.eventCode,
      value.name,
      value.venue,
      value.category,
      value.startsAt,
      Math.round(Number(value.ticketPrice) * 100),
      value.seatsAvailable,
    ],
  );
  return { ...value, id: result.rows[0]!.id };
}

export async function adminSession(db: Pool, app: Express) {
  const user = await createUser(db, 'admin');
  return login(app, user.email);
}
