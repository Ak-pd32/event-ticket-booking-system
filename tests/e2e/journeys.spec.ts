import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test, expect } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const origin = 'http://127.0.0.1:4173';
const password = 'a memorable browser test passphrase';
const screenshots = resolve('docs/screenshots');
async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('link', { name: 'My bookings', exact: true })).toBeVisible();
}
async function createEvent(request: APIRequestContext, name: string, seats = 4) {
  const login = await request.post('/api/auth/login', {
    headers: { Origin: origin },
    data: { email: 'admin@passage.test', password },
  });
  expect(login.ok()).toBeTruthy();
  const response = await request.post('/api/events', {
    headers: { Origin: origin },
    data: {
      eventCode: randomUUID(),
      name,
      venue: 'City Hall',
      category: 'workshop',
      startsAt: new Date(Date.now() + 7 * 86400000).toISOString(),
      ticketPrice: '100.10',
      seatsAvailable: seats,
    },
  });
  expect(response.status()).toBe(201);
  return (await response.json()).data as { id: string };
}
async function accessible(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(result.violations).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy();
}
test('customer registers, filters, books, reloads, cancels and logs out', async ({
  page,
  request,
}, info) => {
  const name = `Workshop ${randomUUID().slice(0, 8)}`;
  await createEvent(request, name);
  // The request fixture shares cookies with this browser context; clear fixture login.
  await request.post('/api/auth/logout', { headers: { Origin: origin } });
  await page.goto('/register');
  await accessible(page);
  const email = `guest-${randomUUID()}@example.test`;
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Account created');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'What’s coming up' })).toBeVisible();
  await accessible(page);
  await mkdir(screenshots, { recursive: true });
  await page.screenshot({
    path: resolve(screenshots, `${info.project.name}-events.png`),
    fullPage: true,
  });
  await page.getByLabel('Event name', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.locator('.event-card')).toHaveCount(1);
  await page.getByRole('button', { name: `Book ${name}`, exact: true }).click();
  await page.getByLabel('Number of tickets').fill('2');
  await expect(page.getByRole('dialog')).toContainText('200.20');
  await accessible(page);
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(page.getByRole('heading', { name: 'You’re going!' })).toBeVisible();
  await page.getByRole('link', { name: 'View my bookings' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await expect(page.locator('.booking-cost')).toContainText('200.20');
  await accessible(page);
  await page.screenshot({
    path: resolve(screenshots, `${info.project.name}-bookings.png`),
    fullPage: true,
  });
  await page.getByRole('button', { name: `Cancel ${name}`, exact: true }).click();
  await page.getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Explore events', exact: true })
    .click();
  await page.getByLabel('Event name', { exact: true }).fill(name);
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.locator('.event-card')).toHaveCount(1);
  await expect(page.locator('.event-card')).toContainText('4 seats available');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  await page.goto('/bookings');
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
});
test('administrator creates, edits, adds seats and archives an event', async ({ page }, info) => {
  await login(page, 'admin@passage.test');
  await page.getByRole('link', { name: 'Manage events' }).click();
  await expect(page.getByRole('heading', { name: 'Your upcoming events' })).toBeVisible();
  await accessible(page);
  await page.screenshot({
    path: resolve(screenshots, `${info.project.name}-admin.png`),
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Create event', exact: true }).click();
  const name = `Admin event ${randomUUID().slice(0, 8)}`;
  await page.getByLabel('Event code').fill(randomUUID());
  await page.getByLabel('Event name', { exact: true }).fill(name);
  await page.getByLabel('Venue', { exact: true }).fill('Studio Eight');
  await page.getByLabel('Category', { exact: true }).fill('design');
  const date = new Date();
  date.setDate(date.getDate() + 30);
  await page
    .getByLabel('Starts at')
    .fill(
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T18:00`,
    );
  await page.getByLabel('Ticket price').fill('250.50');
  await page.getByLabel('Initial seats').fill('0');
  await accessible(page);
  await page.getByRole('button', { name: 'Save event' }).click();
  await expect(page.getByRole('status')).toContainText('Event created');
  await page.getByRole('button', { name: `Edit ${name}`, exact: true }).click();
  await page.getByLabel('Ticket price').fill('300.25');
  await page.getByRole('button', { name: 'Save event' }).click();
  await expect(page.getByRole('status')).toContainText('Event updated');
  await page.getByRole('button', { name: `Add seats to ${name}`, exact: true }).click();
  await page.getByLabel('Seats to add').fill('5');
  await page.getByRole('dialog').getByRole('button', { name: 'Add seats', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Seats added');
  const card = page
    .locator('.admin-card')
    .filter({ has: page.getByRole('heading', { name, exact: true }) });
  await expect(card).toContainText('5 / 5 seats left');
  await expect(card).toContainText('300.25');
  await page.getByRole('button', { name: `Delete ${name}`, exact: true }).click();
  await accessible(page);
  await page.getByRole('button', { name: 'Keep event' }).click();
  await expect(card).toBeVisible();
  await page.getByRole('button', { name: `Delete ${name}`, exact: true }).click();
  await page.getByRole('button', { name: 'Delete event', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Event deleted');
  await expect(card).toHaveCount(0);
});
test('authentication errors, keyboard dialog dismissal and role guard work', async ({
  page,
  request,
}, info) => {
  const email = `role-${randomUUID()}@example.test`;
  expect(
    (
      await request.post('/api/auth/register', {
        headers: { Origin: origin },
        data: { email, password },
      })
    ).status(),
  ).toBe(201);
  await page.goto('/login');
  await accessible(page);
  await page.screenshot({
    path: resolve(screenshots, `${info.project.name}-login.png`),
    fullPage: true,
  });
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('wrong password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('link', { name: 'My bookings' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sold out' })).toBeDisabled();
  const book = page.getByRole('button', { name: 'Book Build Together Summit', exact: true });
  await book.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(book).toBeFocused();
  await page.goto('/admin');
  await expect(
    page.getByRole('heading', { name: 'This page is for event administrators.' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Manage events' })).toHaveCount(0);
});
