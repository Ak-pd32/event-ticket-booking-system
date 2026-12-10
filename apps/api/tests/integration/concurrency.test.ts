import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  adminSession,
  createEvent,
  createUser,
  EVENT,
  login,
  NOW,
  ORIGIN,
  testContext,
} from '../helpers.js';
import { queuedOnEvent } from '../lock-barrier.js';

const context = testContext();
let cookie: string;
let admin: string;
let eventId: string;
beforeEach(async () => {
  cookie = await login(context.app, (await createUser(context.db)).email);
  admin = await adminSession(context.db, context.app);
  eventId = (await createEvent(context.db, { seatsAvailable: 1 })).id;
});
const book = (tickets = 1, session = cookie) =>
  request(context.app)
    .post(`/api/events/${eventId}/book`)
    .set('Origin', ORIGIN)
    .set('Cookie', session)
    .send({ tickets })
    .then((response) => response);
const cancel = (id: string) =>
  request(context.app)
    .post(`/api/bookings/${id}/cancel`)
    .set('Origin', ORIGIN)
    .set('Cookie', cookie)
    .then((response) => response);

async function conserved() {
  const row = (
    await context.db.query(
      `SELECT e.seats_available,e.total_seats,
    COALESCE(sum(b.tickets) FILTER (WHERE b.status='confirmed'),0)::integer AS confirmed
    FROM events e LEFT JOIN bookings b ON b.event_id=e.id WHERE e.id=$1 GROUP BY e.id`,
      [eventId],
    )
  ).rows[0];
  expect(row.seats_available).toBeGreaterThanOrEqual(0);
  expect(row.seats_available + row.confirmed).toBe(row.total_seats);
  return row as { seats_available: number; total_seats: number; confirmed: number };
}

describe('B6 concurrent inventory operations', () => {
  it('allows exactly one of two users to buy the last seat', async () => {
    const other = await login(context.app, (await createUser(context.db)).email);
    const responses = await queuedOnEvent(context.db, eventId, [
      () => book(),
      () => book(1, other),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(await conserved()).toEqual({ seats_available: 0, total_seats: 1, confirmed: 1 });
  });

  it('never oversells under a coordinated burst of requests', async () => {
    await context.db.query('UPDATE events SET seats_available=5,total_seats=5 WHERE id=$1', [
      eventId,
    ]);
    const responses = await queuedOnEvent(
      context.db,
      eventId,
      Array.from({ length: 8 }, () => () => book(2)),
    );
    expect(responses.filter((response) => response.status === 201)).toHaveLength(2);
    expect(responses.filter((response) => response.status === 409)).toHaveLength(6);
    expect(await conserved()).toEqual({ seats_available: 1, total_seats: 5, confirmed: 4 });
  });

  it('restores seats exactly once under two concurrent cancellations', async () => {
    const initial = await book();
    expect(initial.status).toBe(201);
    const responses = await queuedOnEvent(context.db, eventId, [
      () => cancel(initial.body.data.id),
      () => cancel(initial.body.data.id),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(await conserved()).toEqual({ seats_available: 1, total_seats: 1, confirmed: 0 });
  });

  it('conserves seats when booking overlaps cancellation', async () => {
    const initial = await book();
    const responses = await queuedOnEvent(context.db, eventId, [
      () => cancel(initial.body.data.id),
      () => book(),
    ]);
    expect(responses[0]!.status).toBe(200);
    expect([201, 409]).toContain(responses[1]!.status);
    await conserved();
  });

  it('preserves both booking and seat-addition effects', async () => {
    const responses = await queuedOnEvent(context.db, eventId, [
      () => book(),
      () =>
        request(context.app)
          .post(`/api/events/${eventId}/add-seats`)
          .set('Origin', ORIGIN)
          .set('Cookie', admin)
          .send({ seats: 2 })
          .then((response) => response),
    ]);
    expect(responses.map((response) => response.status)).toEqual([201, 200]);
    expect(await conserved()).toEqual({ seats_available: 2, total_seats: 3, confirmed: 1 });
  });

  it('stores a consistent booking price when metadata is edited concurrently', async () => {
    const { seatsAvailable: _seats, ...metadata } = EVENT;
    void _seats;
    const responses = await queuedOnEvent(context.db, eventId, [
      () => book(),
      () =>
        request(context.app)
          .put(`/api/events/${eventId}`)
          .set('Origin', ORIGIN)
          .set('Cookie', admin)
          .send({ ...metadata, ticketPrice: '200.00' })
          .then((response) => response),
    ]);
    expect(responses.map((response) => response.status)).toEqual([201, 200]);
    expect(['100.10', '200.00']).toContain(responses[0]!.body.data.unitPrice);
    expect(responses[0]!.body.data.totalPrice).toBe(responses[0]!.body.data.unitPrice);
    await conserved();
  });

  it('serializes booking against deletion without orphaned records', async () => {
    const responses = await queuedOnEvent(context.db, eventId, [
      () => book(),
      () =>
        request(context.app)
          .delete(`/api/events/${eventId}`)
          .set('Origin', ORIGIN)
          .set('Cookie', admin)
          .then((response) => response),
    ]);
    expect([201, 404]).toContain(responses[0]!.status);
    expect(responses[1]!.status).toBe(204);
    await conserved();
  });

  it('rechecks booking eligibility after waiting for a lock across the start time', async () => {
    await context.db.query('UPDATE events SET starts_at=$1 WHERE id=$2', [
      new Date(NOW.getTime() + 1000),
      eventId,
    ]);
    const responses = await queuedOnEvent(context.db, eventId, [() => book()], () =>
      context.setTime(new Date(NOW.getTime() + 1000)),
    );
    expect(responses[0]!.status).toBe(409);
    expect(responses[0]!.body.error.code).toBe('EVENT_STARTED');
    expect((await conserved()).confirmed).toBe(0);
  });

  it('rechecks cancellation eligibility after waiting across the start time', async () => {
    await context.db.query('UPDATE events SET starts_at=$1 WHERE id=$2', [
      new Date(NOW.getTime() + 1000),
      eventId,
    ]);
    const initial = await book();
    const responses = await queuedOnEvent(
      context.db,
      eventId,
      [() => cancel(initial.body.data.id)],
      () => context.setTime(new Date(NOW.getTime() + 1000)),
    );
    expect(responses[0]!.status).toBe(409);
    expect(responses[0]!.body.error.code).toBe('EVENT_STARTED');
    expect((await conserved()).confirmed).toBe(1);
  });

  it('enforces unique event codes when two creates race', async () => {
    const responses = await Promise.all(
      [1, 2].map(() =>
        request(context.app)
          .post('/api/events')
          .set('Origin', ORIGIN)
          .set('Cookie', admin)
          .send({ ...EVENT, eventCode: 'RACE' }),
      ),
    );
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(
      (await context.db.query("SELECT count(*) FROM events WHERE event_code='RACE'")).rows[0].count,
    ).toBe('1');
  });
});
