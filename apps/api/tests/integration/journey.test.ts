import { beforeAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import SwaggerParser from '@apidevtools/swagger-parser';
import type {
  OpenAPIResponseValidatorArgs,
  IOpenAPIResponseValidator,
} from 'openapi-response-validator';
import request, { type Response } from 'supertest';
import { adminSession, EVENT, ORIGIN, PASSWORD, testContext } from '../helpers.js';
import { repositoryRoot } from '../../../../scripts/database.js';

const { default: ResponseValidator } = createRequire(import.meta.url)(
  'openapi-response-validator',
) as {
  default: new (args: OpenAPIResponseValidatorArgs) => IOpenAPIResponseValidator;
};
type Schema = OpenAPIResponseValidatorArgs['responses'][string]['schema'];
type Contract = {
  paths: Record<
    string,
    Record<
      string,
      {
        responses: Record<string, { content?: Record<string, { schema: Schema }> }>;
      }
    >
  >;
};
let contract: Contract;
const context = testContext();
beforeAll(async () => {
  contract = (await SwaggerParser.dereference(
    resolve(repositoryRoot, 'contracts/openapi.yaml'),
  )) as unknown as Contract;
});

function matches(path: string, method: string, response: Response, status: number) {
  expect(response.status, `${method.toUpperCase()} ${path}`).toBe(status);
  if (status === 204) {
    expect(response.text).toBe('');
    return;
  }
  expect(response.headers['content-type']).toMatch(/application\/json/);
  const schema =
    contract.paths[path]![method]!.responses[String(status)]!.content!['application/json']!.schema;
  const validator = new ResponseValidator({ responses: { [status]: { schema } } });
  expect(
    validator.validateResponse(String(status), response.body),
    `${method.toUpperCase()} ${path} response contract`,
  ).toBeUndefined();
}

describe('B6 complete API integration', () => {
  it('connects every required endpoint through a customer/admin journey and validates its response contract', async () => {
    const registered = await request(context.app)
      .post('/api/auth/register')
      .set('Origin', ORIGIN)
      .send({ email: 'customer@example.test', password: PASSWORD });
    matches('/api/auth/register', 'post', registered, 201);
    const loggedIn = await request(context.app)
      .post('/api/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: 'customer@example.test', password: PASSWORD });
    matches('/api/auth/login', 'post', loggedIn, 200);
    const cookie = (loggedIn.headers['set-cookie'] as unknown as string[])
      .map((value) => value.split(';')[0])
      .join('; ');
    const admin = await adminSession(context.db, context.app);

    const created = await request(context.app)
      .post('/api/events')
      .set('Origin', ORIGIN)
      .set('Cookie', admin)
      .send(EVENT);
    matches('/api/events', 'post', created, 201);
    const id = created.body.data.id as string;
    const listed = await request(context.app).get('/api/events').set('Cookie', cookie);
    matches('/api/events', 'get', listed, 200);
    expect(listed.body.data).toHaveLength(1);
    const searched = await request(context.app)
      .get('/api/events/search')
      .set('Cookie', cookie)
      .query({
        name: 'engineering',
        venue: 'city',
        category: 'conference',
        minPrice: '100',
        maxPrice: '101',
        dateFrom: '2030-02-01T00:00:00Z',
        dateTo: '2030-03-01T00:00:00Z',
      });
    matches('/api/events/search', 'get', searched, 200);
    expect(searched.body.data[0].id).toBe(id);

    const booked = await request(context.app)
      .post(`/api/events/${id}/book`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send({ tickets: 2 });
    matches('/api/events/{id}/book', 'post', booked, 201);
    expect(booked.body.data.totalPrice).toBe('200.20');
    const bookingId = booked.body.data.id as string;
    const history = await request(context.app).get('/api/bookings/me').set('Cookie', cookie);
    matches('/api/bookings/me', 'get', history, 200);
    expect(history.body.data[0].id).toBe(bookingId);

    const { seatsAvailable: _seats, ...metadata } = EVENT;
    void _seats;
    const updated = await request(context.app)
      .put(`/api/events/${id}`)
      .set('Origin', ORIGIN)
      .set('Cookie', admin)
      .send({ ...metadata, ticketPrice: '150.00' });
    matches('/api/events/{id}', 'put', updated, 200);
    expect(updated.body.data.seatsAvailable).toBe(8);
    const original = await request(context.app).get('/api/bookings/me').set('Cookie', cookie);
    expect(original.body.data[0]).toMatchObject({ unitPrice: '100.10', totalPrice: '200.20' });
    const added = await request(context.app)
      .post(`/api/events/${id}/add-seats`)
      .set('Origin', ORIGIN)
      .set('Cookie', admin)
      .send({ seats: 50 });
    matches('/api/events/{id}/add-seats', 'post', added, 200);
    expect(added.body.data).toMatchObject({ seatsAvailable: 58, totalSeats: 60 });

    const cancelled = await request(context.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie);
    matches('/api/bookings/{id}/cancel', 'post', cancelled, 200);
    expect(cancelled.body.data.status).toBe('cancelled');
    const restored = await request(context.app).get('/api/events').set('Cookie', cookie);
    expect(restored.body.data[0].seatsAvailable).toBe(60);
    const deleted = await request(context.app)
      .delete(`/api/events/${id}`)
      .set('Origin', ORIGIN)
      .set('Cookie', admin);
    matches('/api/events/{id}', 'delete', deleted, 204);
    const empty = await request(context.app).get('/api/events').set('Cookie', cookie);
    expect(empty.body).toEqual({ data: [] });
    const retained = await request(context.app).get('/api/bookings/me').set('Cookie', cookie);
    expect(retained.body.data[0]).toMatchObject({
      id: bookingId,
      status: 'cancelled',
      event: { archived: true },
    });
    const unavailable = await request(context.app)
      .post(`/api/events/${id}/book`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send({ tickets: 1 });
    matches('/api/events/{id}/book', 'post', unavailable, 404);
    const unauthorized = await request(context.app).get('/api/events');
    matches('/api/events', 'get', unauthorized, 401);
  });
});
