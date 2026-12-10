import { z } from 'zod';
import { priceSchema } from '../shared/money.js';

export const MAX_SEATS = 2_147_483_647;
const text = (maximum: number) => z.string().trim().min(1).max(maximum);
export const timestamp = z
  .string()
  .datetime({ offset: true })
  .refine((value) => new Date(value).getUTCFullYear() >= 1, 'Use a valid timestamp.');
export const eventMetadata = z
  .object({
    eventCode: text(50).transform((value) => value.toUpperCase()),
    name: text(200),
    venue: text(300),
    category: text(100),
    startsAt: timestamp,
    ticketPrice: priceSchema,
  })
  .strict();
export const newEvent = eventMetadata.extend({
  seatsAvailable: z.number().int().min(0).max(MAX_SEATS),
});
export const positiveCount = z.number().int().min(1).max(MAX_SEATS);
export const addSeatsBody = z.object({ seats: positiveCount }).strict();
export type EventMetadata = z.output<typeof eventMetadata>;
export type NewEvent = z.output<typeof newEvent>;
