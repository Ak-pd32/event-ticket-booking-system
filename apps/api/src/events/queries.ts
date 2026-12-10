import type { Pool } from 'pg';
import { z } from 'zod';
import { priceSchema } from '../shared/money.js';
import { publicEvent, type EventRow } from './repository.js';
import { timestamp } from './schema.js';

export const searchSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    venue: z.string().trim().min(1).max(300).optional(),
    category: z.string().trim().min(1).max(100).optional(),
    dateFrom: timestamp.optional(),
    dateTo: timestamp.optional(),
    minPrice: priceSchema.optional(),
    maxPrice: priceSchema.optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (
      value.minPrice !== undefined &&
      value.maxPrice !== undefined &&
      value.minPrice > value.maxPrice
    ) {
      context.addIssue({
        code: 'custom',
        path: ['maxPrice'],
        message: 'Maximum price must not be below minimum price.',
      });
    }
    if (value.dateFrom && value.dateTo && new Date(value.dateFrom) >= new Date(value.dateTo)) {
      context.addIssue({
        code: 'custom',
        path: ['dateTo'],
        message: 'End time must be after start time.',
      });
    }
  });

function literalPattern(value: string) {
  return `%${value.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}

export function eventQueries(db: Pool, clock: () => Date) {
  return {
    async list(filters: z.output<typeof searchSchema> = {}) {
      const values: unknown[] = [clock()];
      const conditions = ['archived_at IS NULL', 'starts_at > $1'];
      const add = (condition: string, value: unknown) => {
        values.push(value);
        conditions.push(condition.replace('?', `$${values.length}`));
      };
      if (filters.name) add('name ILIKE ?', literalPattern(filters.name));
      if (filters.venue) add('venue ILIKE ?', literalPattern(filters.venue));
      if (filters.category) add('lower(category) = lower(?)', filters.category);
      if (filters.dateFrom) add('starts_at >= ?', filters.dateFrom);
      if (filters.dateTo) add('starts_at < ?', filters.dateTo);
      if (filters.minPrice !== undefined)
        add('ticket_price_minor >= ?', filters.minPrice.toString());
      if (filters.maxPrice !== undefined)
        add('ticket_price_minor <= ?', filters.maxPrice.toString());
      const result = await db.query<EventRow>(
        `SELECT * FROM events WHERE ${conditions.join(' AND ')} ORDER BY starts_at, id`,
        values,
      );
      return result.rows.map(publicEvent);
    },
  };
}
