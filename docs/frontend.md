# Frontend implementation

Final manual review exposed a Windows file-lock race in the database dependency's
temporary directory deletion. Four focused test-first cases drove ordered,
idempotent shutdown, path containment, persistent data protection and bounded
native cleanup retries. Review shutdown then completed without the exception.

Passage is a React SPA connected to the existing API. No mock data is used by the
application. MSW is confined to tests; the review launcher seeds its own disposable
PostgreSQL database. The existing persistent development database is never seeded.

## Feature boundaries

| Route                 | Behavior                                                                                                 | Primary evidence                         |
| --------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `/login`, `/register` | Credentials, errors, registration confirmation, restore/logout                                           | `auth.test.tsx`, real browser journeys   |
| `/`                   | Upcoming events, combined name/venue/category/date/price filters, quantity/availability, booking receipt | `events.test.tsx`, real customer journey |
| `/bookings`           | Current user's history, historical totals, eligible cancellation                                         | `events.test.tsx`, real customer journey |
| `/admin`              | Admin-only create/update/delete and inventory additions                                                  | `admin.test.tsx`, real admin journey     |

The API owns validation, permissions, transactions and time cutoffs. The UI also
prevents invalid whole quantities and disables sold-out or started bookings.
Eligibility updates on a timer; server responses handle races. Mutations disable
their submit button while pending and are never automatically retried.

React Query owns session and server data. Event queries include filters and the
user ID; bookings include the user ID. Successful booking/cancellation/admin
changes invalidate both collections. Booking conflicts also refresh inventory.
Logout/session expiry removes cached user queries. A failed session bootstrap
shows retry rather than pretending the visitor is logged out. Cookie credentials
are included; no token is stored in local storage.

## Display and interaction decisions

- One currency is configured at build time with `VITE_CURRENCY`, default `INR`.
  This labels existing numeric prices; it does not convert currencies. BigInt
  arithmetic preserves cents even above JavaScript's safe integer limit.
- Dates/times display in the browser's local time zone. The filter's through date
  includes that entire local day; it becomes the next local midnight as the API's
  exclusive `dateTo`. An unchanged edit preserves the original full timestamp.
- Categories are free text, matching the API's open category vocabulary.
- Administrative lists cover the API's upcoming, unarchived events. Deleting
  archives an event; cancellation/history continue through the booking endpoints.
- Native dialogs trap focus, support Escape and restore focus on dismissal.
  Visible labels, landmarks, inline errors, clear pending states, reduced-motion
  support, mobile layouts and explicit icon-button labels support usability.
- Abstract event artwork is CSS and decorative. Real names/details remain text.
  No external image assets, analytics, payment gateways or delivery services are used.

## Efficient TDD workflow

F1, F2 and F3 record feature-sized test-first red/green commits, followed by
formatting/refactoring with green tests. Tests assert behavior across React, the
router and HTTP boundary rather than duplicating every component/hook. Exact
money formatting has isolated unit cases. Backend integration tests already
cover database and transaction rules; frontend tests do not repeat ORM internals.

F4 browser tests were added after the component implementation to verify actual
integration, layout and accessibility. Real browser failures drove the label and
focus fixes. An initial review-seed column error and test selector ambiguity were
test-infrastructure corrections, not claimed as product TDD failures.

Focused tests ran during implementation. Full static checks, component/API
regression, production builds and both viewport browser journeys form the final
gate. Automated axe checks cover sampled screens/dialogs; they do not establish
complete accessibility conformance or replace assistive-technology user testing.

The complete application is included in the public repository's `main` branch.
Screenshots, setup instructions, results and the recorded AI conversation copy
are included. Optional hosting is not provided; the candidate must still review
and submit the assessment form and resume.
