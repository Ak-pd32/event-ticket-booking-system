import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import type { Pool } from 'pg';
import { authRoutes } from './auth/routes.js';
import { authService } from './auth/service.js';
import { userRepository } from './auth/repository.js';
import type { AppConfig } from './shared/config.js';
import { eventService } from './events/service.js';
import { eventRoutes } from './events/routes.js';
import { eventQueries } from './events/queries.js';
import { bookingService } from './bookings/service.js';
import { bookingRoutes } from './bookings/routes.js';
import { AppError, errorHandler } from './shared/errors.js';

export interface AppDependencies {
  db: Pool;
  config: AppConfig;
  clock?: () => Date;
}

export function createApp({ db, config, clock = () => new Date() }: AppDependencies) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());
  app.get('/api/health', (_req, res) => res.json({ data: { status: 'ok' } }));
  app.get('/api/ready', async (_req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ data: { status: 'ready' } });
    } catch {
      res.status(503).json({
        error: { code: 'DATABASE_UNAVAILABLE', message: 'Database is unavailable.' },
      });
    }
  });
  app.use('/api', (req, _res, next) => {
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.get('Origin') !== config.appOrigin
    ) {
      throw new AppError(403, 'ORIGIN_FORBIDDEN', 'Request origin is not allowed.');
    }
    next();
  });
  const auth = authRoutes(authService(userRepository(db), config, clock), config);
  app.use('/api/auth', auth.router);
  app.use('/api/events', auth.requireUser);
  app.use('/api/bookings', auth.requireUser);
  app.post('/api/events', auth.requireAdmin);
  app.put('/api/events/:id', auth.requireAdmin);
  app.delete('/api/events/:id', auth.requireAdmin);
  app.post('/api/events/:id/add-seats', auth.requireAdmin);
  app.use('/api/events', eventRoutes(eventService(db, clock), eventQueries(db, clock)));
  app.use('/api', bookingRoutes(bookingService(db, clock)));
  app.use(() => {
    throw new AppError(404, 'NOT_FOUND', 'Resource not found.');
  });
  app.use(errorHandler);
  return app;
}
