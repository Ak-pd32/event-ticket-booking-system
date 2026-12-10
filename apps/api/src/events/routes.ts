import { Router } from 'express';
import { idSchema, parse } from '../shared/validation.js';
import { addSeatsBody, eventMetadata, newEvent } from './schema.js';
import type { eventService } from './service.js';

export function eventRoutes(service: ReturnType<typeof eventService>) {
  const router = Router();
  router.post('/', async (req, res) => {
    res.status(201).json({ data: await service.create(parse(newEvent, req.body)) });
  });
  router.put('/:id', async (req, res) => {
    const id = parse(idSchema, req.params.id);
    res.json({ data: await service.update(id, parse(eventMetadata, req.body)) });
  });
  router.delete('/:id', async (req, res) => {
    await service.archive(parse(idSchema, req.params.id));
    res.sendStatus(204);
  });
  router.post('/:id/add-seats', async (req, res) => {
    const id = parse(idSchema, req.params.id);
    const body = parse(addSeatsBody, req.body);
    res.json({ data: await service.addSeats(id, body.seats) });
  });
  return router;
}
