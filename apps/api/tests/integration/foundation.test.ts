import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import SwaggerParser from '@apidevtools/swagger-parser';
import request from 'supertest';
import type { Pool } from 'pg';
import { foundationApp as createApp } from '../helpers.js';
import { createPool } from '../../src/shared/database.js';
import { assertTestDatabase, migrate, repositoryRoot } from '../../../../scripts/database.js';

let db: Pool;
beforeAll(() => {
  db = createPool(inject('databaseUrl'));
});
afterAll(async () => db.end());

describe('B0 foundation', () => {
  it('reports liveness without exposing configuration', async () => {
    const response = await request(createApp({ db })).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { status: 'ok' } });
  });

  it('reports readiness only when PostgreSQL answers', async () => {
    const response = await request(createApp({ db })).get('/api/ready');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { status: 'ready' } });
  });

  it('returns a safe 503 when PostgreSQL is unavailable', async () => {
    const unavailable = createPool(inject('databaseUrl'));
    await unavailable.end();
    const response = await request(createApp({ db: unavailable })).get('/api/ready');
    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      error: { code: 'DATABASE_UNAVAILABLE', message: 'Database is unavailable.' },
    });
  });

  it('returns the documented JSON error for an unknown route', async () => {
    const response = await request(createApp({ db })).get('/api/no-such-route');
    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Resource not found.' },
    });
  });

  it('rejects malformed JSON with a safe error', async () => {
    const response = await request(createApp({ db }))
      .post('/api/no-such-route')
      .set('Content-Type', 'application/json')
      .send('{');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
    expect(JSON.stringify(response.body)).not.toMatch(/stack|SyntaxError/);
  });

  it('creates the persistent users, events and bookings tables', async () => {
    const result = await db.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'",
    );
    expect(result.rows.map((row) => row.table_name)).toEqual(
      expect.arrayContaining(['users', 'events', 'bookings']),
    );
  });

  it('does not rerun an applied migration', async () => {
    expect(await migrate(inject('databaseUrl'))).toHaveLength(0);
  });

  it('preserves data when a separate application pool reconnects', async () => {
    const id = randomUUID();
    await db.query('INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3)', [
      id,
      `${id}@example.test`,
      'test-hash',
    ]);
    const other = createPool(inject('databaseUrl'));
    try {
      const result = await other.query('SELECT id FROM users WHERE id = $1', [id]);
      expect(result.rows).toEqual([{ id }]);
    } finally {
      await other.end();
      await db.query('DELETE FROM users WHERE id = $1', [id]);
    }
  });

  it('enforces role, email normalization and event inventory constraints in PostgreSQL', async () => {
    const client = await db.connect();
    try {
      await expect(
        client.query(
          "INSERT INTO users (email, password_hash, role) VALUES ('x@test', 'x', 'owner')",
        ),
      ).rejects.toMatchObject({ code: '23514' });
      await expect(
        client.query("INSERT INTO users (email, password_hash) VALUES ('UPPER@test', 'x')"),
      ).rejects.toMatchObject({ code: '23514' });
      await expect(
        client.query(
          `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_minor,
            seats_available, total_seats) VALUES ('BAD', 'n', 'v', 'c', now(), 100, 2, 1)`,
        ),
      ).rejects.toMatchObject({ code: '23514' });
    } finally {
      client.release();
    }
  });

  it('has a valid OpenAPI contract covering every required endpoint', async () => {
    const path = resolve(repositoryRoot, 'contracts/openapi.yaml');
    expect(existsSync(path), 'OpenAPI contract must exist').toBe(true);
    const spec = await SwaggerParser.validate(path);
    const required = [
      ['/api/auth/register', 'post'],
      ['/api/auth/login', 'post'],
      ['/api/events', 'post'],
      ['/api/events', 'get'],
      ['/api/events/search', 'get'],
      ['/api/events/{id}', 'put'],
      ['/api/events/{id}', 'delete'],
      ['/api/events/{id}/book', 'post'],
      ['/api/events/{id}/add-seats', 'post'],
      ['/api/bookings/me', 'get'],
      ['/api/bookings/{id}/cancel', 'post'],
    ];
    for (const [pathName, method] of required) {
      expect(spec.paths?.[pathName!]).toHaveProperty(method!);
    }
  });

  it('refuses destructive test setup against a non-test database', () => {
    expect(() => assertTestDatabase('postgresql://localhost/event_booking')).toThrow(/_test/);
    expect(() => assertTestDatabase('postgresql://localhost/event_booking_test')).not.toThrow();
  });
});
