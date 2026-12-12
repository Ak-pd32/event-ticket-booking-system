import type { Event, User, Booking } from '../src/lib/models';

export const user: User = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'sam@example.test',
  role: 'user',
};
export const event: Event = {
  id: '22222222-2222-4222-8222-222222222222',
  eventCode: 'BUILD-01',
  name: 'Build Together Summit',
  venue: 'City Convention Centre',
  category: 'conference',
  startsAt: '2030-06-15T10:00:00Z',
  ticketPrice: '100.10',
  seatsAvailable: 10,
  totalSeats: 20,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};
export const booking: Booking = {
  id: '33333333-3333-4333-8333-333333333333',
  userId: user.id,
  eventId: event.id,
  tickets: 2,
  unitPrice: '100.10',
  totalPrice: '200.20',
  bookedAt: '2026-12-01T00:00:00Z',
  status: 'confirmed',
  cancelledAt: null,
  event: {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    startsAt: event.startsAt,
    archived: false,
  },
};
