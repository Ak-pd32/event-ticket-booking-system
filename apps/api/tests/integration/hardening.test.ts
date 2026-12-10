import { describe, expect, it } from 'vitest';
import { SignJWT } from 'jose';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createUser, JWT_SECRET, NOW, ORIGIN, PASSWORD, testContext } from '../helpers.js';

const context = testContext();

describe('B6 security regressions', () => {
  it.each(['expiration', 'issuedAt', 'futureIssuedAt'] as const)(
    'rejects a token with invalid %s claims',
    async (missing) => {
      const user = await createUser(context.db);
      const seconds = Math.floor(NOW.getTime() / 1000);
      let jwt = new SignJWT({})
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(user.id)
        .setIssuer('event-booking-api')
        .setAudience('event-booking-web');
      if (missing !== 'expiration') jwt = jwt.setExpirationTime(seconds + 1800);
      if (missing !== 'issuedAt')
        jwt = jwt.setIssuedAt(seconds + (missing === 'futureIssuedAt' ? 60 : 0));
      const token = await jwt.sign(new TextEncoder().encode(JWT_SECRET));
      const response = await request(context.app)
        .get('/api/auth/me')
        .set('Cookie', `event_session=${token}`);
      expect(response.status).toBe(401);
    },
  );

  it('rejects a token signed with a non-allowlisted algorithm', async () => {
    const user = await createUser(context.db);
    const seconds = Math.floor(NOW.getTime() / 1000);
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS384' })
      .setSubject(user.id)
      .setIssuer('event-booking-api')
      .setAudience('event-booking-web')
      .setIssuedAt(seconds)
      .setExpirationTime(seconds + 1800)
      .sign(new TextEncoder().encode(JWT_SECRET));
    expect(
      (await request(context.app).get('/api/auth/me').set('Cookie', `event_session=${token}`))
        .status,
    ).toBe(401);
  });

  it('uses Secure cookies in production and hides framework identification', async () => {
    const origin = 'https://tickets.example.test';
    const user = await createUser(context.db);
    const app = createApp({
      db: context.db,
      config: { jwtSecret: JWT_SECRET, appOrigin: origin, production: true },
      clock: () => NOW,
    });
    const response = await request(app)
      .post('/api/auth/login')
      .set('Origin', origin)
      .send({ email: user.email, password: PASSWORD });
    expect(response.status).toBe(200);
    expect((response.headers['set-cookie'] as unknown as string[])[0]).toMatch(/; Secure/);
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('bounds repeated authentication attempts', async () => {
    const statuses: number[] = [];
    for (let index = 0; index < 21; index++) {
      const response = await request(context.app)
        .post('/api/auth/login')
        .set('Origin', ORIGIN)
        .send({ email: 'unknown@example.test', password: PASSWORD });
      statuses.push(response.status);
    }
    expect(statuses.slice(0, 20)).toEqual(Array(20).fill(401));
    expect(statuses[20]).toBe(429);
  });

  it('rejects oversized bodies with a safe JSON error', async () => {
    const response = await request(context.app)
      .post('/api/auth/register')
      .set('Origin', ORIGIN)
      .send({ email: 'a@example.test', password: 'x'.repeat(20_000) });
    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('BODY_TOO_LARGE');
  });
});
