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

const book = (tickets: unknown, id = eventId) =>
  request(context.app)
    .post(`/api/events/${id}/book`)
    .set('Origin', ORIGIN)
    .set('Cookie', cookie)
    .send({ tickets });

async function unchanged() {
  expect(
    (await context.db.query('SELECT seats_available FROM events WHERE id=$1', [eventId])).rows[0]
      .seats_available,
  ).toBe(10);
  expect((await context.db.query('SELECT count(*) FROM bookings')).rows[0].count).toBe('0');
}

describe('B4 ticket booking', () => {
  it('creates a complete confirmed booking and deducts exactly its tickets', async () => {
    const response = await book(3);
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      id: expect.any(String),
      userId,
      eventId,
      tickets: 3,
      unitPrice: '100.10',
      totalPrice: '300.30',
      bookedAt: NOW.toISOString(),
      status: 'confirmed',
      cancelledAt: null,
      event: { id: eventId, eventCode: 'CONF-001', archived: false },
    });
    const row = (await context.db.query('SELECT * FROM bookings')).rows[0];
    expect(row).toMatchObject({
      user_id: userId,
      event_id: eventId,
      tickets: 3,
      unit_price_minor: '10010',
      total_price_minor: '30030',
      status: 'confirmed',
    });
    expect(row.booked_at).toEqual(NOW);
    expect(
      (await context.db.query('SELECT seats_available FROM events WHERE id=$1', [eventId])).rows[0]
        .seats_available,
    ).toBe(7);
  });

  it('allows booking all remaining seats', async () => {
    expect((await book(10)).status).toBe(201);
    expect(
      (await context.db.query('SELECT seats_available FROM events WHERE id=$1', [eventId])).rows[0]
        .seats_available,
    ).toBe(0);
    const second = await book(1);
    expect(second.status).toBe(409);
    expect((await context.db.query('SELECT count(*) FROM bookings')).rows[0].count).toBe('1');
  });

  it.each([undefined, null, 0, -1, 1.5, '2', 2147483648])(
    'rejects ticket quantity %s without any mutation',
    async (tickets) => {
      expect((await book(tickets)).status).toBe(400);
      await unchanged();
    },
  );

  it('rejects tickets exceeding availability without any mutation', async () => {
    const response = await book(11);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('INSUFFICIENT_SEATS');
    await unchanged();
  });

  it.each(['2029-12-31T23:59:59Z', '2030-01-01T00:00:00Z'])(
    'rejects an event starting at %s',
    async (start) => {
      await context.db.query('UPDATE events SET starts_at=$1 WHERE id=$2', [start, eventId]);
      const response = await book(1);
      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('EVENT_STARTED');
      await unchanged();
    },
  );

  it('rejects an archived event without mutation', async () => {
    await context.db.query('UPDATE events SET archived_at=$1 WHERE id=$2', [NOW, eventId]);
    expect((await book(1)).status).toBe(404);
    await unchanged();
  });

  it.each([
    ['invalid', 400],
    ['11111111-1111-4111-8111-111111111111', 404],
  ] as const)('handles event id %s', async (id, status) => {
    expect((await book(1, id)).status).toBe(status);
    await unchanged();
  });

  it('rejects client-selected user, status, price or total fields', async () => {
    const response = await request(context.app)
      .post(`/api/events/${eventId}/book`)
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send({
        tickets: 1,
        userId: crypto.randomUUID(),
        unitPrice: '0',
        totalPrice: '0',
        status: 'confirmed',
      });
    expect(response.status).toBe(400);
    await unchanged();
  });

  it('preserves exact totals beyond the JavaScript safe-integer range', async () => {
    await context.db.query(
      'UPDATE events SET seats_available=2147483647,total_seats=2147483647,ticket_price_minor=100000000 WHERE id=$1',
      [eventId],
    );
    const response = await book(2147483647);
    expect(response.status).toBe(201);
    expect(response.body.data.totalPrice).toBe('2147483647000000.00');
  });

  it('rolls back the seat deduction if inserting the booking fails', async () => {
    await context.db
      .query(`CREATE FUNCTION reject_booking_insert() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'forced booking write failure'; END $$;
      CREATE TRIGGER reject_booking BEFORE INSERT ON bookings FOR EACH ROW EXECUTE FUNCTION reject_booking_insert();`);
    try {
      const response = await book(2);
      expect(response.status).toBe(500);
      expect(JSON.stringify(response.body)).not.toContain('forced booking');
      await unchanged();
    } finally {
      await context.db.query(
        'DROP TRIGGER reject_booking ON bookings; DROP FUNCTION reject_booking_insert()',
      );
    }
  });
});
