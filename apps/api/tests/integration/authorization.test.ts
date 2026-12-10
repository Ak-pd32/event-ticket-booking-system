import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createUser, login, ORIGIN, testContext } from '../helpers.js';

const context = testContext();
const id = '11111111-1111-4111-8111-111111111111';
const routes = [
  ['get', '/api/events'],
  ['get', '/api/events/search'],
  ['post', '/api/events'],
  ['put', `/api/events/${id}`],
  ['delete', `/api/events/${id}`],
  ['post', `/api/events/${id}/book`],
  ['post', `/api/events/${id}/add-seats`],
  ['get', '/api/bookings/me'],
  ['post', `/api/bookings/${id}/cancel`],
] as const;

describe('B1 authorization', () => {
  it.each(routes)('protects %s %s', async (method, path) => {
    const response = await request(context.app)[method](path).set('Origin', ORIGIN).send({});
    expect(response.status).toBe(401);
  });

  it.each([routes[2], routes[3], routes[4], routes[6]])(
    'rejects a normal user on admin operation %s %s',
    async (method, path) => {
      const user = await createUser(context.db);
      const cookie = await login(context.app, user.email);
      const response = await request(context.app)
        [method](path)
        .set('Origin', ORIGIN)
        .set('Cookie', cookie)
        .send({});
      expect(response.status).toBe(403);
    },
  );
});
