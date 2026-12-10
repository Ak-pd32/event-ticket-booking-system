import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createEvent, createUser, login, NOW, ORIGIN, testContext } from '../helpers.js';

const context = testContext();
let cookie: string;
let userId: string;
let eventId: string;
beforeEach(async () => {
  const user = await createUser(context.db);
  userId = user.id;
  cookie = await login(context.app, user.email);
  eventId = (await createEvent(context.db)).id;
});
async function booking(tickets = 2, session = cookie) {
  const response = await request(context.app)
    .post(`/api/events/${eventId}/book`)
    .set('Origin', ORIGIN)
    .set('Cookie', session)
    .send({ tickets });
  expect(response.status).toBe(201);
  return response.body.data.id as string;
}
const cancel = (id: string, session = cookie) =>
  request(context.app)
    .post(`/api/bookings/${id}/cancel`)
    .set('Origin', ORIGIN)
    .set('Cookie', session);
async function state(id: string) {
  return (
    await context.db.query(
      `SELECT b.status,b.cancelled_at,e.seats_available
    FROM bookings b JOIN events e ON e.id=b.event_id WHERE b.id=$1`,
      [id],
    )
  ).rows[0];
}

describe('B5 booking history and cancellation', () => {
  it('returns an empty history for a new user', async () => {
    const response = await request(context.app).get('/api/bookings/me').set('Cookie', cookie);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: [] });
  });

  it('returns only the current user even if another userId is supplied', async () => {
    const own = await booking();
    const other = await createUser(context.db);
    const otherCookie = await login(context.app, other.email);
    await booking(1, otherCookie);
    const response = await request(context.app)
      .get('/api/bookings/me')
      .set('Cookie', cookie)
      .query({ userId: other.id });
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({ id: own, userId });
  });

  it('includes confirmed and cancelled bookings in newest-first order', async () => {
    const first = await booking();
    expect((await cancel(first)).status).toBe(200);
    context.setTime(new Date(NOW.getTime() + 1000));
    const second = await booking(1);
    const response = await request(context.app).get('/api/bookings/me').set('Cookie', cookie);
    expect(response.status).toBe(200);
    expect(
      response.body.data.map((value: { id: string; status: string }) => [value.id, value.status]),
    ).toEqual([
      [second, 'confirmed'],
      [first, 'cancelled'],
    ]);
  });

  it('retains historical price and total after an event price change', async () => {
    await booking(3);
    await context.db.query('UPDATE events SET ticket_price_minor=99999 WHERE id=$1', [eventId]);
    const response = await request(context.app).get('/api/bookings/me').set('Cookie', cookie);
    expect(response.status).toBe(200);
    expect(response.body.data[0]).toMatchObject({ unitPrice: '100.10', totalPrice: '300.30' });
  });

  it('cancels an owned booking and restores exactly its tickets', async () => {
    const id = await booking();
    const response = await cancel(id);
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id,
      status: 'cancelled',
      cancelledAt: NOW.toISOString(),
      totalPrice: '200.20',
    });
    expect(await state(id)).toEqual({
      status: 'cancelled',
      cancelled_at: NOW,
      seats_available: 10,
    });
  });

  it('rejects another user without changing status or seats', async () => {
    const id = await booking();
    const other = await createUser(context.db);
    const otherCookie = await login(context.app, other.email);
    const response = await cancel(id, otherCookie);
    expect(response.status).toBe(403);
    expect(await state(id)).toEqual({
      status: 'confirmed',
      cancelled_at: null,
      seats_available: 8,
    });
  });

  it.each(['2030-01-01T00:00:00Z', '2029-12-31T23:59:59Z'])(
    'rejects cancellation when the event starts at %s',
    async (start) => {
      const id = await booking();
      await context.db.query('UPDATE events SET starts_at=$1 WHERE id=$2', [start, eventId]);
      const response = await cancel(id);
      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('EVENT_STARTED');
      expect(await state(id)).toEqual({
        status: 'confirmed',
        cancelled_at: null,
        seats_available: 8,
      });
    },
  );

  it('rejects a second cancellation without restoring seats again', async () => {
    const id = await booking();
    expect((await cancel(id)).status).toBe(200);
    const repeat = await cancel(id);
    expect(repeat.status).toBe(409);
    expect(repeat.body.error.code).toBe('ALREADY_CANCELLED');
    expect((await state(id)).seats_available).toBe(10);
  });

  it('retains history and permits eligible cancellation after event archival', async () => {
    const id = await booking();
    await context.db.query('UPDATE events SET archived_at=$1 WHERE id=$2', [NOW, eventId]);
    const history = await request(context.app).get('/api/bookings/me').set('Cookie', cookie);
    expect(history.status).toBe(200);
    expect(history.body.data[0].event.archived).toBe(true);
    expect((await cancel(id)).status).toBe(200);
  });

  it.each([
    ['invalid', 400],
    ['11111111-1111-4111-8111-111111111111', 404],
  ] as const)('handles booking id %s', async (id, status) => {
    expect((await cancel(id)).status).toBe(status);
  });

  it('rejects cancellation payloads that try to choose restored seats', async () => {
    const id = await booking();
    const response = await cancel(id).send({ tickets: 100 });
    expect(response.status).toBe(400);
    expect((await state(id)).seats_available).toBe(8);
  });

  it('rolls back cancellation status if seat restoration fails', async () => {
    const id = await booking();
    await context.db
      .query(`CREATE FUNCTION reject_seat_restore() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'forced restore failure'; END $$;
      CREATE TRIGGER reject_restore BEFORE UPDATE ON events FOR EACH ROW
      WHEN (NEW.seats_available > OLD.seats_available) EXECUTE FUNCTION reject_seat_restore();`);
    try {
      const response = await cancel(id);
      expect(response.status).toBe(500);
      expect(JSON.stringify(response.body)).not.toContain('forced restore');
      expect(await state(id)).toEqual({
        status: 'confirmed',
        cancelled_at: null,
        seats_available: 8,
      });
    } finally {
      await context.db.query(
        'DROP TRIGGER reject_restore ON events; DROP FUNCTION reject_seat_restore()',
      );
    }
  });
});
