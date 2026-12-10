import type { PoolClient } from 'pg';
import { money } from '../shared/money.js';

export interface BookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  unit_price_minor: string;
  total_price_minor: string;
  booked_at: Date;
  status: 'confirmed' | 'cancelled';
  cancelled_at: Date | null;
  event_code: string;
  event_name: string;
  event_venue: string;
  event_starts_at: Date;
  event_archived_at: Date | null;
}

export const bookingSelection = `SELECT b.*,e.event_code,e.name AS event_name,
  e.venue AS event_venue,e.starts_at AS event_starts_at,e.archived_at AS event_archived_at
  FROM bookings b JOIN events e ON e.id=b.event_id`;

export function publicBooking(row: BookingRow) {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    unitPrice: money(row.unit_price_minor),
    totalPrice: money(row.total_price_minor),
    bookedAt: row.booked_at.toISOString(),
    status: row.status,
    cancelledAt: row.cancelled_at?.toISOString() ?? null,
    event: {
      id: row.event_id,
      eventCode: row.event_code,
      name: row.event_name,
      venue: row.event_venue,
      startsAt: row.event_starts_at.toISOString(),
      archived: row.event_archived_at !== null,
    },
  };
}

export function bookingRepository() {
  return {
    async create(
      client: PoolClient,
      input: {
        userId: string;
        eventId: string;
        tickets: number;
        unitPriceMinor: string;
        totalPriceMinor: string;
        bookedAt: Date;
      },
    ) {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO bookings (user_id,event_id,tickets,unit_price_minor,total_price_minor,booked_at)
          VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        [
          input.userId,
          input.eventId,
          input.tickets,
          input.unitPriceMinor,
          input.totalPriceMinor,
          input.bookedAt,
        ],
      );
      const result = await client.query<BookingRow>(`${bookingSelection} WHERE b.id=$1`, [
        inserted.rows[0]!.id,
      ]);
      return result.rows[0]!;
    },
  };
}
