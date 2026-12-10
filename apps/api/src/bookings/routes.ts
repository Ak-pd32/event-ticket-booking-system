import { Router } from 'express';
import { z } from 'zod';
import { positiveCount } from '../events/schema.js';
import { idSchema, parse } from '../shared/validation.js';
import type { bookingService } from './service.js';

const ticketsBody = z.object({ tickets: positiveCount }).strict();

export function bookingRoutes(service: ReturnType<typeof bookingService>) {
  const router = Router();
  router.post('/events/:id/book', async (req, res) => {
    const id = parse(idSchema, req.params.id);
    const body = parse(ticketsBody, req.body);
    res.status(201).json({ data: await service.book(res.locals.user.id, id, body.tickets) });
  });
  return router;
}
