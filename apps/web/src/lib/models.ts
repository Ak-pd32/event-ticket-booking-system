export interface User {
  id: string;
  email: string;
  role: 'user' | 'admin';
}
export interface Event {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  seatsAvailable: number;
  totalSeats: number;
  createdAt: string;
  updatedAt: string;
}
export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: string;
  totalPrice: string;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
  cancelledAt: string | null;
  event: Pick<Event, 'id' | 'eventCode' | 'name' | 'venue' | 'startsAt'> & { archived: boolean };
}
export type EventInput = Pick<
  Event,
  'eventCode' | 'name' | 'venue' | 'category' | 'startsAt' | 'ticketPrice'
> & { seatsAvailable?: number };
