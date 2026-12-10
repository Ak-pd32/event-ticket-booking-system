import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { adminSession, createEvent, EVENT, ORIGIN, testContext } from '../helpers.js';

const context = testContext();
let cookie: string;
beforeEach(async () => {
  cookie = await adminSession(context.db, context.app);
});
const metadata = () => {
  const { seatsAvailable: _seats, ...fields } = EVENT;
  void _seats;
  return fields;
};

describe('B2 event administration', () => {
  it('creates an event with normalized code and every required field', async () => {
    const response = await request(context.app)
      .post('/api/events')
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send({ ...EVENT, eventCode: ' conf-001 ' });
    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({
      ...EVENT,
      startsAt: '2030-02-15T10:00:00.000Z',
      id: expect.any(String),
      totalSeats: 10,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    const row = (await context.db.query('SELECT * FROM events')).rows[0];
    expect(row.event_code).toBe('CONF-001');
    expect(row.ticket_price_minor).toBe('10010');
  });

  it.each([
    { name: '' },
    { eventCode: ' ' },
    { venue: '' },
    { category: '' },
    { startsAt: '2030-01-01T10:00:00' },
    { startsAt: 'invalid' },
    { ticketPrice: '-1.00' },
    { ticketPrice: '1.001' },
    { ticketPrice: 1 },
    { ticketPrice: '1000000.01' },
    { seatsAvailable: -1 },
    { seatsAvailable: 1.5 },
    { seatsAvailable: '2' },
    { seatsAvailable: 2147483648 },
    { unexpected: true },
  ])('rejects invalid event fields without persistence: %j', async (change) => {
    const response = await request(context.app)
      .post('/api/events')
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send({ ...EVENT, ...change });
    expect(response.status).toBe(400);
    expect((await context.db.query('SELECT count(*) FROM events')).rows[0].count).toBe('0');
  });

  it('accepts free events with zero seats', async () => {
    const response = await request(context.app)
      .post('/api/events')
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send({ ...EVENT, ticketPrice: '0', seatsAvailable: 0 });
    expect(response.status).toBe(201);
    expect(response.body.data.ticketPrice).toBe('0.00');
    expect(response.body.data.seatsAvailable).toBe(0);
  });

  it('rejects a duplicate normalized event code', async () => {
    await createEvent(context.db);
    const response = await request(context.app)
      .post('/api/events')
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send({ ...EVENT, eventCode: ' conf-001 ' });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EVENT_CODE_EXISTS');
    expect((await context.db.query('SELECT count(*) FROM events')).rows[0].count).toBe('1');
  });

  it('updates metadata while preserving inventory and its own event code', async () => {
    const event = await createEvent(context.db, { seatsAvailable: 7 });
    const response = await request(context.app)
      .put(`/api/events/${event.id}`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send({ ...metadata(), name: 'Updated', ticketPrice: '123.45' });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      name: 'Updated',
      ticketPrice: '123.45',
      seatsAvailable: 7,
      totalSeats: 7,
    });
  });

  it('rejects a duplicate code on update and leaves the original record unchanged', async () => {
    await createEvent(context.db);
    const event = await createEvent(context.db, { eventCode: 'SECOND' });
    const response = await request(context.app)
      .put(`/api/events/${event.id}`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send({ ...metadata(), name: 'Changed' });
    expect(response.status).toBe(409);
    const row = (
      await context.db.query('SELECT event_code, name FROM events WHERE id=$1', [event.id])
    ).rows[0];
    expect(row).toEqual({ event_code: 'SECOND', name: EVENT.name });
  });

  it('rejects inventory overwrite through metadata PUT', async () => {
    const event = await createEvent(context.db);
    const response = await request(context.app)
      .put(`/api/events/${event.id}`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send(EVENT);
    expect(response.status).toBe(400);
  });

  it('adds exactly the requested seats to availability and total capacity', async () => {
    const event = await createEvent(context.db);
    const response = await request(context.app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send({ seats: 50 });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ seatsAvailable: 60, totalSeats: 60 });
  });

  it.each([undefined, null, 0, -1, 1.5, '2', 2147483648])(
    'rejects seat addition %s without changing inventory',
    async (seats) => {
      const event = await createEvent(context.db);
      const response = await request(context.app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Origin', ORIGIN)
        .set('Cookie', cookie)
        .send({ seats });
      expect(response.status).toBe(400);
      const row = (
        await context.db.query('SELECT seats_available, total_seats FROM events WHERE id=$1', [
          event.id,
        ])
      ).rows[0];
      expect(row).toEqual({ seats_available: 10, total_seats: 10 });
    },
  );

  it('rejects capacity overflow without changing seats', async () => {
    const event = await createEvent(context.db, { seatsAvailable: 2147483647 });
    const response = await request(context.app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send({ seats: 1 });
    expect(response.status).toBe(409);
    expect(
      (await context.db.query('SELECT seats_available FROM events WHERE id=$1', [event.id])).rows[0]
        .seats_available,
    ).toBe(2147483647);
  });

  it('archives an event and rejects repeated deletion and seat additions', async () => {
    const event = await createEvent(context.db);
    const response = await request(context.app)
      .delete(`/api/events/${event.id}`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie);
    expect(response.status).toBe(204);
    expect(
      (await context.db.query('SELECT archived_at FROM events WHERE id=$1', [event.id])).rows[0]
        .archived_at,
    ).toBeInstanceOf(Date);
    const repeat = await request(context.app)
      .delete(`/api/events/${event.id}`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie);
    expect(repeat.status).toBe(404);
    const seats = await request(context.app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send({ seats: 1 });
    expect(seats.status).toBe(404);
  });

  it.each([
    ['invalid', 400],
    ['11111111-1111-4111-8111-111111111111', 404],
  ] as const)('handles event id %s', async (id, status) => {
    const response = await request(context.app)
      .put(`/api/events/${id}`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send(metadata());
    expect(response.status).toBe(status);
  });
});
