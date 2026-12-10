import type { Pool } from 'pg';
import { inTransaction } from '../shared/database.js';
import { AppError } from '../shared/errors.js';
import { isDatabaseError } from '../shared/validation.js';
import { eventRepository, publicEvent } from './repository.js';
import { MAX_SEATS, type EventMetadata, type NewEvent } from './schema.js';

async function uniqueCode<T>(work: () => Promise<T>) {
  try {
    return await work();
  } catch (error) {
    if (isDatabaseError(error, '23505', 'events_event_code_key')) {
      throw new AppError(409, 'EVENT_CODE_EXISTS', 'An event with this code already exists.');
    }
    throw error;
  }
}

export function eventService(db: Pool, clock: () => Date) {
  const events = eventRepository(db);
  return {
    create: (input: NewEvent) => uniqueCode(async () => publicEvent(await events.create(input))),
    update: (id: string, input: EventMetadata) =>
      uniqueCode(() =>
        inTransaction(db, async (client) => {
          await events.lock(client, id);
          return publicEvent(await events.update(client, id, input, clock()));
        }),
      ),
    archive: (id: string) =>
      inTransaction(db, async (client) => {
        await events.lock(client, id);
        await events.archive(client, id, clock());
      }),
    addSeats: (id: string, seats: number) =>
      inTransaction(db, async (client) => {
        const event = await events.lock(client, id);
        if (seats > MAX_SEATS - event.total_seats) {
          throw new AppError(
            409,
            'CAPACITY_LIMIT',
            'The resulting capacity exceeds the supported limit.',
          );
        }
        return publicEvent(await events.addSeats(client, id, seats, clock()));
      }),
  };
}
