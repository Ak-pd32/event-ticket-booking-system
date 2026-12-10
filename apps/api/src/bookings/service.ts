import type { Pool } from 'pg';
import { eventRepository } from '../events/repository.js';
import { inTransaction } from '../shared/database.js';
import { AppError } from '../shared/errors.js';
import { bookingRepository, publicBooking } from './repository.js';

export function bookingService(db: Pool, clock: () => Date) {
  const events = eventRepository(db);
  const bookings = bookingRepository();
  return {
    book: (userId: string, eventId: string, tickets: number) =>
      inTransaction(db, async (client) => {
        const event = await events.lock(client, eventId);
        const now = clock();
        if (now >= event.starts_at)
          throw new AppError(409, 'EVENT_STARTED', 'This event has already started.');
        if (tickets > event.seats_available) {
          throw new AppError(
            409,
            'INSUFFICIENT_SEATS',
            `Only ${event.seats_available} seats are available.`,
          );
        }
        const total = BigInt(event.ticket_price_minor) * BigInt(tickets);
        await events.reserve(client, eventId, tickets, now);
        const booking = await bookings.create(client, {
          userId,
          eventId,
          tickets,
          unitPriceMinor: event.ticket_price_minor,
          totalPriceMinor: total.toString(),
          bookedAt: now,
        });
        return publicBooking(booking);
      }),
  };
}
