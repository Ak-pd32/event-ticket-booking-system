import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { event } from './fixtures';

export const server = setupServer(
  http.get('*/api/auth/me', () =>
    HttpResponse.json({ error: { message: 'Authentication required.' } }, { status: 401 }),
  ),
  http.get('*/api/events', () => HttpResponse.json({ data: [event] })),
  http.get('*/api/events/search', () => HttpResponse.json({ data: [event] })),
  http.get('*/api/bookings/me', () => HttpResponse.json({ data: [] })),
);
