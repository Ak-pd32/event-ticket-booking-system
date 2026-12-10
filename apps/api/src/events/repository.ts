import type { Pool, PoolClient } from 'pg';
import { AppError } from '../shared/errors.js';
import { money } from '../shared/money.js';
import type { EventMetadata, NewEvent } from './schema.js';

export interface EventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: Date;
  ticket_price_minor: string;
  seats_available: number;
  total_seats: number;
  archived_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export function publicEvent(row: EventRow) {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAt: row.starts_at.toISOString(),
    ticketPrice: money(row.ticket_price_minor),
    seatsAvailable: row.seats_available,
    totalSeats: row.total_seats,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

const fields = (input: EventMetadata) => [
  input.eventCode,
  input.name,
  input.venue,
  input.category,
  input.startsAt,
  input.ticketPrice.toString(),
];

export function eventRepository(db: Pool) {
  return {
    async create(input: NewEvent) {
      const result = await db.query<EventRow>(
        `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_minor,
          seats_available, total_seats) VALUES ($1,$2,$3,$4,$5,$6,$7,$7) RETURNING *`,
        [...fields(input), input.seatsAvailable],
      );
      return result.rows[0]!;
    },
    async lock(client: PoolClient, id: string, includeArchived = false) {
      const result = await client.query<EventRow>('SELECT * FROM events WHERE id=$1 FOR UPDATE', [
        id,
      ]);
      const row = result.rows[0];
      if (!row || (!includeArchived && row.archived_at)) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
      }
      return row;
    },
    async update(client: PoolClient, id: string, input: EventMetadata, now: Date) {
      const result = await client.query<EventRow>(
        `UPDATE events SET event_code=$1,name=$2,venue=$3,category=$4,starts_at=$5,
          ticket_price_minor=$6,updated_at=$7 WHERE id=$8 RETURNING *`,
        [...fields(input), now, id],
      );
      return result.rows[0]!;
    },
    async archive(client: PoolClient, id: string, now: Date) {
      await client.query('UPDATE events SET archived_at=$1,updated_at=$1 WHERE id=$2', [now, id]);
    },
    async addSeats(client: PoolClient, id: string, seats: number, now: Date) {
      const result = await client.query<EventRow>(
        `UPDATE events SET seats_available=seats_available+$1,total_seats=total_seats+$1,
          updated_at=$2 WHERE id=$3 RETURNING *`,
        [seats, now, id],
      );
      return result.rows[0]!;
    },
    async reserve(client: PoolClient, id: string, tickets: number, now: Date) {
      await client.query(
        'UPDATE events SET seats_available=seats_available-$1,updated_at=$2 WHERE id=$3',
        [tickets, now, id],
      );
    },
    async restore(client: PoolClient, id: string, tickets: number, now: Date) {
      await client.query(
        'UPDATE events SET seats_available=seats_available+$1,updated_at=$2 WHERE id=$3',
        [tickets, now, id],
      );
    },
  };
}
