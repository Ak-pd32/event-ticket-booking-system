import { describe, expect, it } from 'vitest';
import { verify } from '@node-rs/argon2';
import { SignJWT } from 'jose';
import request from 'supertest';
import { createUser, JWT_SECRET, login, NOW, ORIGIN, PASSWORD, testContext } from '../helpers.js';

const context = testContext();

describe('B1 authentication', () => {
  it('registers a normal user with normalized email and an Argon2id hash', async () => {
    const response = await request(context.app)
      .post('/api/auth/register')
      .set('Origin', ORIGIN)
      .send({ email: '  Person@Example.test ', password: PASSWORD });
    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({
      id: expect.any(String),
      email: 'person@example.test',
      role: 'user',
    });
    const result = await context.db.query('SELECT password_hash FROM users');
    expect(result.rows[0].password_hash).toMatch(/^\$argon2id\$/);
    expect(await verify(result.rows[0].password_hash as string, PASSWORD)).toBe(true);
    expect(JSON.stringify(response.body)).not.toMatch(/password|hash/);
  });

  it.each([
    {},
    { email: 'invalid', password: PASSWORD },
    { email: 'a@example.test', password: 'short' },
    { email: 'a@example.test', password: 'x'.repeat(129) },
    { email: 'a@example.test', password: PASSWORD, role: 'admin' },
  ])('rejects invalid registration without creating a user: %j', async (body) => {
    const response = await request(context.app)
      .post('/api/auth/register')
      .set('Origin', ORIGIN)
      .send(body);
    expect(response.status).toBe(400);
    expect((await context.db.query('SELECT count(*) FROM users')).rows[0].count).toBe('0');
  });

  it('rejects duplicate normalized emails', async () => {
    const user = await createUser(context.db);
    const response = await request(context.app)
      .post('/api/auth/register')
      .set('Origin', ORIGIN)
      .send({ email: user.email.toUpperCase(), password: PASSWORD });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_EXISTS');
    expect((await context.db.query('SELECT count(*) FROM users')).rows[0].count).toBe('1');
  });

  it('logs in and restores a session from its HttpOnly cookie', async () => {
    const user = await createUser(context.db);
    const response = await request(context.app)
      .post('/api/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: user.email.toUpperCase(), password: PASSWORD });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: user });
    const cookies = response.headers['set-cookie'] as unknown as string[];
    expect(cookies[0]).toMatch(/HttpOnly/);
    expect(cookies[0]).toMatch(/SameSite=Lax/);
    const me = await request(context.app).get('/api/auth/me').set('Cookie', cookies);
    expect(me.status).toBe(200);
    expect(me.body).toEqual({ data: user });
  });

  it('uses the same error for wrong passwords and unknown users', async () => {
    const user = await createUser(context.db);
    const responses = await Promise.all(
      [user.email, 'unknown@example.test'].map((email) =>
        request(context.app)
          .post('/api/auth/login')
          .set('Origin', ORIGIN)
          .send({ email, password: 'incorrect password' }),
      ),
    );
    for (const response of responses) expect(response.status).toBe(401);
    expect(responses[0]!.body).toEqual(responses[1]!.body);
  });

  it('rejects absent, malformed and tampered session tokens', async () => {
    const user = await createUser(context.db);
    const cookie = await login(context.app, user.email);
    for (const token of ['', 'event_session=invalid', `${cookie}tampered`]) {
      const response = await request(context.app).get('/api/auth/me').set('Cookie', token);
      expect(response.status).toBe(401);
    }
  });

  it('rejects an expired token even when its signature is valid', async () => {
    const user = await createUser(context.db);
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setIssuer('event-booking-api')
      .setAudience('event-booking-web')
      .setIssuedAt(Math.floor(NOW.getTime() / 1000) - 60)
      .setExpirationTime(Math.floor(NOW.getTime() / 1000) - 1)
      .sign(new TextEncoder().encode(JWT_SECRET));
    const response = await request(context.app)
      .get('/api/auth/me')
      .set('Cookie', `event_session=${token}`);
    expect(response.status).toBe(401);
  });

  it('rejects a token after the associated user is removed', async () => {
    const user = await createUser(context.db);
    const cookie = await login(context.app, user.email);
    await context.db.query('DELETE FROM users WHERE id = $1', [user.id]);
    const response = await request(context.app).get('/api/auth/me').set('Cookie', cookie);
    expect(response.status).toBe(401);
  });

  it('clears the session cookie on logout', async () => {
    const response = await request(context.app).post('/api/auth/logout').set('Origin', ORIGIN);
    expect(response.status).toBe(204);
    const cookies = response.headers['set-cookie'] as unknown as string[];
    expect(cookies[0]).toMatch(/event_session=;/);
    expect(cookies[0]).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  it.each([undefined, 'https://attacker.example'])('rejects mutation origin %s', async (origin) => {
    let action = request(context.app).post('/api/auth/register');
    if (origin) action = action.set('Origin', origin);
    const response = await action.send({ email: 'new@example.test', password: PASSWORD });
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ORIGIN_FORBIDDEN');
  });
});
