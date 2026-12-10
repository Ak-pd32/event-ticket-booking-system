import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { adminSession, createEvent, EVENT, ORIGIN, testContext } from '../helpers.js';

const context = testContext();
let admin: string;
beforeEach(async () => {
  admin = await adminSession(context.db, context.app);
});

describe('B6 input contract boundaries', () => {
  it.each(Object.keys(EVENT))('requires event field %s', async (field) => {
    const body = Object.fromEntries(Object.entries(EVENT).filter(([key]) => key !== field));
    const response = await request(context.app)
      .post('/api/events')
      .set('Origin', ORIGIN)
      .set('Cookie', admin)
      .send(body);
    expect(response.status).toBe(400);
    expect((await context.db.query('SELECT count(*) FROM events')).rows[0].count).toBe('0');
  });

  it.each(['2030-01-01T00:00:00+23:00', '9999-12-31T23:59:59-14:00'])(
    'rejects unsupported timestamp %s at the HTTP boundary',
    async (startsAt) => {
      const response = await request(context.app)
        .post('/api/events')
        .set('Origin', ORIGIN)
        .set('Cookie', admin)
        .send({ ...EVENT, startsAt });
      expect(response.status).toBe(400);
      expect((await context.db.query('SELECT count(*) FROM events')).rows[0].count).toBe('0');
    },
  );

  it('filters and books free tickets without dropping a zero price bound', async () => {
    const free = await createEvent(context.db, {
      eventCode: 'FREE',
      ticketPrice: '0.00',
      seatsAvailable: 2,
    });
    await createEvent(context.db);
    const response = await request(context.app)
      .get('/api/events/search')
      .set('Cookie', admin)
      .query({ minPrice: '0', maxPrice: '0' });
    expect(response.status).toBe(200);
    expect(response.body.data.map((event: { id: string }) => event.id)).toEqual([free.id]);
    const booked = await request(context.app)
      .post(`/api/events/${free.id}/book`)
      .set('Origin', ORIGIN)
      .set('Cookie', admin)
      .send({ tickets: 2 });
    expect(booked.status).toBe(201);
    expect(booked.body.data).toMatchObject({ unitPrice: '0.00', totalPrice: '0.00' });
  });
});
