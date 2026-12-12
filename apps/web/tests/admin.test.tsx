import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { App } from '../src/App';
import { server } from './server';
import { event, user } from './fixtures';

function open(role: 'admin' | 'user' = 'admin') {
  server.use(http.get('*/api/auth/me', () => HttpResponse.json({ data: { ...user, role } })));
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <App />
    </MemoryRouter>,
  );
}
describe('F3 event administration', () => {
  it('denies the administration route to ordinary users', async () => {
    open('user');
    expect(
      await screen.findByRole('heading', { name: 'This page is for event administrators.' }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Create event' })).not.toBeInTheDocument();
  });
  it('creates an event with all required fields and initial inventory', async () => {
    let body: unknown;
    server.use(
      http.post('*/api/events', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ data: event }, { status: 201 });
      }),
    );
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Create event' }));
    await userEvent.type(screen.getByLabelText('Event code'), 'NEW-01');
    await userEvent.type(screen.getByLabelText('Event name'), 'New experience');
    await userEvent.type(screen.getByLabelText('Venue'), 'City Hall');
    await userEvent.type(screen.getByLabelText('Category'), 'music');
    await userEvent.type(screen.getByLabelText('Starts at'), '2030-06-15T16:30');
    await userEvent.type(screen.getByLabelText('Ticket price'), '100.10');
    await userEvent.type(screen.getByLabelText('Initial seats'), '20');
    await userEvent.click(screen.getByRole('button', { name: 'Save event' }));
    await waitFor(() =>
      expect(body).toEqual({
        eventCode: 'NEW-01',
        name: 'New experience',
        venue: 'City Hall',
        category: 'music',
        startsAt: new Date(2030, 5, 15, 16, 30).toISOString(),
        ticketPrice: '100.10',
        seatsAvailable: 20,
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('status')).toHaveTextContent('Event created');
  });
  it('edits metadata without resubmitting seat counts', async () => {
    let body: unknown;
    server.use(
      http.put(`*/api/events/${event.id}`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ data: event });
      }),
    );
    open();
    await userEvent.click(await screen.findByRole('button', { name: `Edit ${event.name}` }));
    expect(screen.queryByLabelText('Initial seats')).not.toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Event name'));
    await userEvent.type(screen.getByLabelText('Event name'), 'Updated experience');
    await userEvent.click(screen.getByRole('button', { name: 'Save event' }));
    await waitFor(() =>
      expect(body).toMatchObject({ name: 'Updated experience', ticketPrice: event.ticketPrice }),
    );
    expect(body).not.toHaveProperty('seatsAvailable');
    expect(body).not.toHaveProperty('totalSeats');
  });
  it('adds whole seats using the dedicated inventory endpoint', async () => {
    let body: unknown;
    server.use(
      http.post(`*/api/events/${event.id}/add-seats`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ data: event });
      }),
    );
    open();
    await userEvent.click(
      await screen.findByRole('button', { name: `Add seats to ${event.name}` }),
    );
    const input = screen.getByLabelText('Seats to add');
    await userEvent.type(input, '0');
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Add seats' }),
    ).toBeDisabled();
    await userEvent.clear(input);
    await userEvent.type(input, '5');
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Add seats' }),
    );
    await waitFor(() => expect(body).toEqual({ seats: 5 }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
  it('requires explicit deletion confirmation and retains the history explanation', async () => {
    let deleted = false;
    server.use(
      http.delete(`*/api/events/${event.id}`, () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    open();
    await userEvent.click(await screen.findByRole('button', { name: `Delete ${event.name}` }));
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Existing bookings stay in booking history',
    );
    expect(deleted).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Delete event' }));
    await waitFor(() => expect(deleted).toBe(true));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
  it('keeps entered values and displays duplicate-code errors from the API', async () => {
    server.use(
      http.put(`*/api/events/${event.id}`, () =>
        HttpResponse.json({ error: { message: 'Event code already exists.' } }, { status: 409 }),
      ),
    );
    open();
    await userEvent.click(await screen.findByRole('button', { name: `Edit ${event.name}` }));
    await userEvent.click(screen.getByRole('button', { name: 'Save event' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Event code already exists.');
    expect(screen.getByLabelText('Event name')).toHaveValue(event.name);
  });
});
