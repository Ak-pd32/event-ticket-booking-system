import { Router, type RequestHandler } from 'express';
import { idSchema, parse } from '../shared/validation.js';
import { addSeatsBody, eventMetadata, newEvent } from './schema.js';
import type { eventService } from './service.js';
import { searchSchema, type eventQueries } from './queries.js';

export function eventRoutes(
  service: ReturnType<typeof eventService>,
  queries: ReturnType<typeof eventQueries>,
  requireAdmin: RequestHandler,
) {
  const router = Router();
  router.get('/', async (_req, res) => res.json({ data: await queries.list() }));
  router.get('/search', async (req, res) => {
    res.json({ data: await queries.list(parse(searchSchema, req.query)) });
  });
  router.post('/', requireAdmin, async (req, res) => {
    res.status(201).json({ data: await service.create(parse(newEvent, req.body)) });
  });
  router.put('/:id', requireAdmin, async (req, res) => {
    const id = parse(idSchema, req.params.id);
    res.json({ data: await service.update(id, parse(eventMetadata, req.body)) });
  });
  router.delete('/:id', requireAdmin, async (req, res) => {
    await service.archive(parse(idSchema, req.params.id));
    res.sendStatus(204);
  });
  router.post('/:id/add-seats', requireAdmin, async (req, res) => {
    const id = parse(idSchema, req.params.id);
    const body = parse(addSeatsBody, req.body);
    res.json({ data: await service.addSeats(id, body.seats) });
  });
  return router;
}
