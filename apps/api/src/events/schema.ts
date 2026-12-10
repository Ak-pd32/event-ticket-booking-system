import { z } from 'zod';
import { priceSchema } from '../shared/money.js';

export const MAX_SEATS = 2_147_483_647;
const text = (maximum: number) => z.string().trim().min(1).max(maximum);
export const timestamp = z
  .string()
  .datetime({ offset: true })
  .refine((value) => {
    const year = new Date(value).getUTCFullYear();
    const offset = /[+-](\d{2}):(\d{2})$/.exec(value);
    const offsetMinutes = offset ? Number(offset[1]) * 60 + Number(offset[2]) : 0;
    return year >= 1 && year <= 9999 && offsetMinutes <= 14 * 60;
  }, 'Use a timestamp with a supported UTC year (0001-9999) and an offset within 14 hours.');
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
