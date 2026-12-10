import { Router } from 'express';
import { z } from 'zod';
import { positiveCount } from '../events/schema.js';
import { idSchema, parse } from '../shared/validation.js';
import type { bookingService } from './service.js';

const ticketsBody = z.object({ tickets: positiveCount }).strict();

export function bookingRoutes(service: ReturnType<typeof bookingService>) {
  const router = Router();
  router.get('/bookings/me', async (_req, res) => {
    res.json({ data: await service.mine(res.locals.user.id) });
  });
  router.post('/bookings/:id/cancel', async (req, res) => {
    const id = parse(idSchema, req.params.id);
    parse(z.object({}).strict(), req.body ?? {});
    res.json({ data: await service.cancel(res.locals.user.id, id) });
  });
  router.post('/events/:id/book', async (req, res) => {
    const id = parse(idSchema, req.params.id);
    const body = parse(ticketsBody, req.body);
    res.status(201).json({ data: await service.book(res.locals.user.id, id, body.tickets) });
  });
  return router;
}
