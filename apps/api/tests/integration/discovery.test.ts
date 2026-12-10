import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createEvent, createUser, login, NOW, testContext } from '../helpers.js';

const context = testContext();
let cookie: string;
let first: string;
let second: string;
beforeEach(async () => {
  const user = await createUser(context.db);
  cookie = await login(context.app, user.email);
  first = (
    await createEvent(context.db, {
      eventCode: 'A',
      name: 'TypeScript 100% Conference',
      venue: 'North_Hall',
      startsAt: '2030-02-01T10:00:00Z',
      ticketPrice: '100.10',
      seatsAvailable: 0,
    })
  ).id;
  second = (
    await createEvent(context.db, {
      eventCode: 'B',
      name: 'Music Night',
      venue: 'South Hall',
      category: 'concert',
      startsAt: '2030-03-01T10:00:00Z',
      ticketPrice: '200.00',
    })
  ).id;
  await createEvent(context.db, { eventCode: 'PAST', startsAt: '2029-12-31T23:59:59Z' });
  await createEvent(context.db, { eventCode: 'STARTED', startsAt: NOW.toISOString() });
  const archived = await createEvent(context.db, { eventCode: 'ARCHIVED' });
  await context.db.query('UPDATE events SET archived_at=$1 WHERE id=$2', [NOW, archived.id]);
});

describe('B3 upcoming discovery', () => {
  it('lists only upcoming active events, ordered and including sold-out events', async () => {
    const response = await request(context.app).get('/api/events').set('Cookie', cookie);
    expect(response.status).toBe(200);
    expect(response.body.data.map((event: { id: string }) => event.id)).toEqual([first, second]);
    expect(response.body.data[0].seatsAvailable).toBe(0);
  });

  it.each([
    [{ name: 'typescript' }, 'first'],
    [{ venue: 'NORTH_' }, 'first'],
    [{ category: 'CONCERT' }, 'second'],
    [{ minPrice: '200.00' }, 'second'],
    [{ maxPrice: '100.10' }, 'first'],
    [{ dateFrom: '2030-03-01T10:00:00Z' }, 'second'],
    [{ dateTo: '2030-03-01T10:00:00Z' }, 'first'],
    [{ name: '%' }, 'first'],
    [{ venue: '_' }, 'first'],
    [{ category: 'conference', minPrice: '100.10', maxPrice: '100.10' }, 'first'],
    [
      {
        name: 'music',
        venue: 'south',
        category: 'concert',
        minPrice: '200',
        maxPrice: '200',
        dateFrom: '2030-03-01T10:00:00Z',
        dateTo: '2030-03-02T00:00:00Z',
      },
      'second',
    ],
  ] as const)('filters %j correctly', async (query, expected) => {
    const response = await request(context.app)
      .get('/api/events/search')
      .set('Cookie', cookie)
      .query(query);
    expect(response.status).toBe(200);
    expect(response.body.data.map((event: { id: string }) => event.id)).toEqual([
      expected === 'first' ? first : second,
    ]);
  });

  it.each([{ name: 'missing' }, { name: "' OR 1=1 --" }, { name: 'music', venue: 'north' }])(
    'returns an empty result for %j',
    async (query) => {
      const response = await request(context.app)
        .get('/api/events/search')
        .set('Cookie', cookie)
        .query(query);
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ data: [] });
    },
  );

  it.each([
    { minPrice: '2', maxPrice: '1' },
    { minPrice: '-1' },
    { maxPrice: 'abc' },
    { dateFrom: '2030-03-02T00:00:00Z', dateTo: '2030-03-01T00:00:00Z' },
    { dateFrom: 'invalid' },
    { name: '' },
    { name: ['a', 'b'] },
    { unknown: 'x' },
  ])('rejects invalid filters %j', async (query) => {
    const response = await request(context.app)
      .get('/api/events/search')
      .set('Cookie', cookie)
      .query(query);
    expect(response.status).toBe(400);
  });

  it('returns an empty list when there are no upcoming events', async () => {
    context.setTime(new Date('2031-01-01T00:00:00Z'));
    const response = await request(context.app).get('/api/events').set('Cookie', cookie);
    // Establish a fresh session at the advanced clock instead of using an expired token.
    expect(response.status).toBe(401);
    const user = (await context.db.query('SELECT email FROM users')).rows[0];
    const fresh = await login(context.app, user.email as string);
    const current = await request(context.app).get('/api/events').set('Cookie', fresh);
    expect(current.status).toBe(200);
    expect(current.body).toEqual({ data: [] });
  });
});
