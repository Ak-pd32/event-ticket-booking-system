import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { App } from '../src/App';
import { server } from './server';
import { user } from './fixtures';

function open(path = '/') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('F1 authentication and navigation', () => {
  it('shows sign-in for an unauthenticated visitor', async () => {
    open();
    expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeVisible();
    expect(screen.getByLabelText('Email address')).toBeVisible();
  });

  it('logs in through the API and displays authenticated event navigation', async () => {
    let submitted: unknown;
    server.use(
      http.post('*/api/auth/login', async ({ request }) => {
        submitted = await request.json();
        return HttpResponse.json({ data: user });
      }),
    );
    open();
    await userEvent.type(await screen.findByLabelText('Email address'), user.email);
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse battery staple');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('link', { name: 'My bookings' })).toBeVisible();
    expect(submitted).toEqual({ email: user.email, password: 'correct horse battery staple' });
    expect(screen.queryByRole('link', { name: 'Manage events' })).not.toBeInTheDocument();
  });

  it('shows a useful credential error without losing the email', async () => {
    server.use(
      http.post('*/api/auth/login', () =>
        HttpResponse.json(
          { error: { message: 'Email or password is incorrect.' } },
          { status: 401 },
        ),
      ),
    );
    open();
    await userEvent.type(await screen.findByLabelText('Email address'), user.email);
    await userEvent.type(screen.getByLabelText('Password'), 'incorrect password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
    expect(screen.getByLabelText('Email address')).toHaveValue(user.email);
  });

  it('registers a new account and returns to sign-in with a confirmation', async () => {
    let submitted: unknown;
    server.use(
      http.post('*/api/auth/register', async ({ request }) => {
        submitted = await request.json();
        return HttpResponse.json({ data: user }, { status: 201 });
      }),
    );
    open('/register');
    await userEvent.type(await screen.findByLabelText('Email address'), user.email);
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse battery staple');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Account created');
    expect(submitted).toEqual({ email: user.email, password: 'correct horse battery staple' });
  });

  it('restores an admin session and logs out', async () => {
    server.use(
      http.get('*/api/auth/me', () => HttpResponse.json({ data: { ...user, role: 'admin' } })),
      http.post('*/api/auth/logout', () => new HttpResponse(null, { status: 204 })),
    );
    open();
    expect(await screen.findByRole('link', { name: 'Manage events' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  });

  it('shows connection failure with a retry instead of pretending the user is logged out', async () => {
    server.use(
      http.get('*/api/auth/me', () =>
        HttpResponse.json({ error: { message: 'Service unavailable.' } }, { status: 503 }),
      ),
    );
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Service unavailable.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
  });
});
