import express from 'express';
import helmet from 'helmet';
import type { Pool } from 'pg';
import { AppError, errorHandler } from './shared/errors.js';

export interface AppDependencies {
  db: Pool;
}

export function createApp({ db }: AppDependencies) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '16kb' }));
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
  app.use(() => {
    throw new AppError(404, 'NOT_FOUND', 'Resource not found.');
  });
  app.use(errorHandler);
  return app;
}
