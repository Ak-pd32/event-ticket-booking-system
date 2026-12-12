import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { App } from '../src/App';
import { server } from './server';
import { booking, event, user } from './fixtures';

function open(path = '/') {
  server.use(http.get('*/api/auth/me', () => HttpResponse.json({ data: user })));
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}
describe('F2 discovery and booking', () => {
  it('shows event details and combines all search filters using the backend contract', async () => {
    let search: URL | undefined;
    server.use(
      http.get('*/api/events/search', ({ request }) => {
        search = new URL(request.url);
        return HttpResponse.json({ data: [event] });
      }),
    );
    open();
    expect(await screen.findByRole('heading', { name: event.name })).toBeVisible();
    expect(screen.getByText(event.venue)).toBeVisible();
    await userEvent.type(screen.getByLabelText('Event name'), 'Build');
    await userEvent.type(screen.getByLabelText('Venue'), 'City');
    await userEvent.type(screen.getByLabelText('Category'), 'conference');
    await userEvent.click(screen.getByText('Dates & price range'));
    await userEvent.type(screen.getByLabelText('From date'), '2030-06-01');
    await userEvent.type(screen.getByLabelText('Through date'), '2030-06-30');
    await userEvent.type(screen.getByLabelText('Minimum price'), '50.00');
    await userEvent.type(screen.getByLabelText('Maximum price'), '200.00');
    await userEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    await waitFor(() => expect(search?.searchParams.get('name')).toBe('Build'));
    expect(search?.searchParams.get('venue')).toBe('City');
    expect(search?.searchParams.get('category')).toBe('conference');
    expect(search?.searchParams.get('minPrice')).toBe('50.00');
    expect(search?.searchParams.get('maxPrice')).toBe('200.00');
    expect(new Date(search!.searchParams.get('dateFrom')!).getTime()).toBe(
      new Date(2030, 5, 1).getTime(),
    );
    expect(new Date(search!.searchParams.get('dateTo')!).getTime()).toBe(
      new Date(2030, 6, 1).getTime(),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByLabelText('Event name')).toHaveValue('');
  });
  it('disables booking for sold out and started events', async () => {
    server.use(
      http.get('*/api/events', () =>
        HttpResponse.json({
          data: [
            { ...event, seatsAvailable: 0 },
            { ...event, id: 'past', name: 'Past event', startsAt: '2000-01-01T00:00:00Z' },
          ],
        }),
      ),
    );
    open();
    expect(await screen.findByRole('button', { name: 'Sold out' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Event started' })).toBeDisabled();
  });
  it('shows an empty state and can recover from a failed event request', async () => {
    server.use(
      http.get('*/api/events', () =>
        HttpResponse.json({ error: { message: 'Events are unavailable.' } }, { status: 503 }),
      ),
    );
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Events are unavailable.');
    server.use(http.get('*/api/events', () => HttpResponse.json({ data: [] })));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'No events found.' })).toBeVisible();
  });
  it('books a whole quantity with an exact total and refreshes the inventory', async () => {
    let payload: unknown;
    let eventReads = 0;
    server.use(
      http.get('*/api/events', () => {
        eventReads++;
        return HttpResponse.json({ data: [event] });
      }),
      http.post(`*/api/events/${event.id}/book`, async ({ request }) => {
        payload = await request.json();
        return HttpResponse.json({ data: booking }, { status: 201 });
      }),
    );
    open();
    await userEvent.click(await screen.findByRole('button', { name: `Book ${event.name}` }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.clear(dialog.getByLabelText('Number of tickets'));
    await userEvent.type(dialog.getByLabelText('Number of tickets'), '2');
    expect(dialog.getByText(/200\.20/)).toBeVisible();
    await userEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }));
    expect(await screen.findByRole('heading', { name: 'You’re going!' })).toBeVisible();
    expect(payload).toEqual({ tickets: 2 });
    await waitFor(() => expect(eventReads).toBeGreaterThan(1));
  });
  it('prevents fractional and excessive quantities before sending a booking', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: `Book ${event.name}` }));
    const quantity = screen.getByLabelText('Number of tickets');
    await userEvent.clear(quantity);
    await userEvent.type(quantity, '1.5');
    expect(screen.getByRole('button', { name: 'Confirm booking' })).toBeDisabled();
    await userEvent.clear(quantity);
    await userEvent.type(quantity, '11');
    expect(screen.getByRole('button', { name: 'Confirm booking' })).toBeDisabled();
  });
  it('keeps the dialog open on a seat conflict and refreshes availability', async () => {
    let reads = 0;
    server.use(
      http.get('*/api/events', () => {
        reads++;
        return HttpResponse.json({ data: [event] });
      }),
      http.post(`*/api/events/${event.id}/book`, () =>
        HttpResponse.json({ error: { message: 'Not enough seats available.' } }, { status: 409 }),
      ),
    );
    open();
    await userEvent.click(await screen.findByRole('button', { name: `Book ${event.name}` }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not enough seats available.');
    expect(screen.getByRole('dialog')).toBeVisible();
    await waitFor(() => expect(reads).toBeGreaterThan(1));
  });
  it('returns to sign-in when a protected request reports an expired session', async () => {
    server.use(
      http.get('*/api/events', () =>
        HttpResponse.json({ error: { message: 'Authentication required.' } }, { status: 401 }),
      ),
    );
    open();
    expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  });
});
describe('F2 my bookings and cancellation', () => {
  it('loads booking history and restores seats through cancellation', async () => {
    let cancelled = false;
    server.use(
      http.get('*/api/bookings/me', () =>
        HttpResponse.json({
          data: [{ ...booking, status: cancelled ? 'cancelled' : 'confirmed' }],
        }),
      ),
      http.post(`*/api/bookings/${booking.id}/cancel`, () => {
        cancelled = true;
        return HttpResponse.json({ data: { ...booking, status: 'cancelled' } });
      }),
    );
    open('/bookings');
    expect(await screen.findByRole('heading', { name: event.name })).toBeVisible();
    expect(screen.getByText(/200\.20/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: `Cancel ${event.name}` }));
    expect(screen.getByRole('dialog')).toHaveTextContent('return 2 seats');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));
    expect(await screen.findByText('Cancelled')).toBeVisible();
    expect(screen.queryByRole('button', { name: `Cancel ${event.name}` })).not.toBeInTheDocument();
  });
  it('preserves cancelled and past bookings without allowing another cancellation', async () => {
    server.use(
      http.get('*/api/bookings/me', () =>
        HttpResponse.json({
          data: [
            { ...booking, status: 'cancelled' },
            {
              ...booking,
              id: 'past',
              event: { ...booking.event, name: 'Past event', startsAt: '2000-01-01T00:00:00Z' },
            },
          ],
        }),
      ),
    );
    open('/bookings');
    expect(await screen.findByText('Cancelled')).toBeVisible();
    expect(screen.getByText('Event finished')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Cancel Build/ })).not.toBeInTheDocument();
  });
  it('shows an empty history with a way to discover events', async () => {
    open('/bookings');
    expect(
      await screen.findByRole('heading', { name: 'Your next story starts here.' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Find an event' })).toHaveAttribute('href', '/');
  });
});
