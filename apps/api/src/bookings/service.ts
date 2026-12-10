import type { Pool } from 'pg';
import { eventRepository } from '../events/repository.js';
import { inTransaction } from '../shared/database.js';
import { AppError } from '../shared/errors.js';
import { bookingRepository, publicBooking } from './repository.js';

export function bookingService(db: Pool, clock: () => Date) {
  const events = eventRepository(db);
  const bookings = bookingRepository(db);
  return {
    mine: async (userId: string) => (await bookings.mine(userId)).map(publicBooking),
    cancel: (userId: string, id: string) =>
      inTransaction(db, async (client) => {
        const reference = await bookings.reference(client, id);
        if (reference.user_id !== userId)
          throw new AppError(403, 'FORBIDDEN', 'Only the booking owner can cancel it.');
        // Every inventory operation locks the event first, then the booking if needed.
        const event = await events.lock(client, reference.event_id, true);
        const booking = await bookings.lock(client, id);
        if (booking.user_id !== userId)
          throw new AppError(403, 'FORBIDDEN', 'Only the booking owner can cancel it.');
        if (booking.status === 'cancelled')
          throw new AppError(409, 'ALREADY_CANCELLED', 'This booking is already cancelled.');
        const now = clock();
        if (now >= event.starts_at)
          throw new AppError(409, 'EVENT_STARTED', 'This event has already started.');
        const cancelled = await bookings.cancel(client, id, now);
        await events.restore(client, reference.event_id, booking.tickets, now);
        return publicBooking(cancelled);
      }),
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
