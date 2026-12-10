import { Router, type CookieOptions, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { AppConfig } from '../shared/config.js';
import { AppError } from '../shared/errors.js';
import { parse } from '../shared/validation.js';
import type { User } from './repository.js';
import { SESSION_SECONDS, type authService } from './service.js';
import { registrationSchema, loginSchema } from './schema.js';

declare module 'express-serve-static-core' {
  interface Locals {
    user: User;
  }
}

export function authRoutes(service: ReturnType<typeof authService>, config: AppConfig) {
  const router = Router();
  const cookieOptions: CookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.production,
    path: '/api',
  };
  const requireUser: RequestHandler = async (req, res, next) => {
    res.locals.user = await service.authenticate(req.cookies?.event_session);
    next();
  };
  const requireAdmin: RequestHandler = (_req, res, next) => {
    if (res.locals.user.role !== 'admin')
      throw new AppError(403, 'FORBIDDEN', 'Administrator access required.');
    next();
  };
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many authentication attempts. Try again later.',
        },
      }),
  });
  router.post('/register', limiter, async (req, res) => {
    const body = parse(registrationSchema, req.body);
    res.status(201).json({ data: await service.register(body.email, body.password) });
  });
  router.post('/login', limiter, async (req, res) => {
    const body = parse(loginSchema, req.body);
    const result = await service.login(body.email, body.password);
    res.cookie('event_session', result.token, { ...cookieOptions, maxAge: SESSION_SECONDS * 1000 });
    res.json({ data: result.user });
  });
  router.get('/me', requireUser, (_req, res) => res.json({ data: res.locals.user }));
  router.post('/logout', (_req, res) => {
    res.clearCookie('event_session', cookieOptions);
    res.sendStatus(204);
  });
  return { router, requireUser, requireAdmin };
}
