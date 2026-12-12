# Event Ticket Booking System

A full-stack assessment application developed through small, test-first increments.
The backend uses TypeScript, Express and PostgreSQL. The Passage SPA uses React,
HTML5, Tailwind CSS and responsive CSS, with React Router and TanStack Query.

## Current status

B0-B6 backend features are implemented and verified with 168 tests, including
real PostgreSQL integration, coordinated concurrency and a complete API journey.
The frontend is implemented: authentication, combined event search, booking,
history, cancellation and administrator event/inventory management. It has 27
component/boundary tests and six real browser journeys across desktop and mobile.
See the [screenshots](docs/screenshots/README.md) for the finished screens.
Four additional tooling regressions protect temporary database cleanup; the API
test runner now executes 172 cases in total.
See [requirements](docs/requirements.md), [decisions](docs/decisions.md), and the
[execution plan](docs/execution-plan.md).

## Screenshots

The [full gallery](docs/screenshots/README.md) includes desktop and mobile views
of authentication, discovery, booking history and administration. These screenshots
use the real API and a disposable PostgreSQL review database.

<details>
<summary>Event discovery (desktop)</summary>

![Passage event discovery](docs/screenshots/desktop-events.png)

</details>

<details>
<summary>Booking history (desktop)</summary>

![Passage booking history](docs/screenshots/desktop-bookings.png)

</details>

<details>
<summary>Event administration (mobile)</summary>

![Passage mobile administration](docs/screenshots/mobile-admin.png)

</details>

## Prerequisites and setup

- Node.js 22.12 or newer and npm.
- PostgreSQL for an external database, or the isolated local PostgreSQL launcher.

Run `npm ci` from the repository root. Tests start a real, temporary PostgreSQL
server automatically when `TEST_DATABASE_URL` is absent. They never substitute an
in-memory database. Set `TEST_DATABASE_URL` only to a disposable database whose
name ends in `_test`; test tables are reset between cases.

Run `npm run dev:local` to start a real PostgreSQL instance and API together.
Its database is bound to loopback and persisted under the ignored `.local/development`
directory. The development-only database password is not suitable for production.
No system service or machine-wide database installation is created. Stop with Ctrl+C.
This command generates a process-local JWT secret when none is configured, so a
restart requires a new login. The API is at `http://127.0.0.1:3000/api/health`.

In a second terminal, run `npm run dev:web`, then open `http://localhost:5173`.
Use that exact hostname: it matches the launcher's default `APP_ORIGIN`. Vite
proxies `/api` to the backend; HttpOnly session cookies stay on the browser's
origin. Register a customer account in the UI, or provision an administrator below.
No demo accounts or events are added to the persistent development database.

For a disposable, populated review app, run `npm run dev:review` and open
`http://127.0.0.1:4173`. It creates a temporary real PostgreSQL database, six sample
events, and a **test-only** administrator (`admin@passage.test`, password
`a memorable browser test passphrase`). Register any customer account to try
booking. Stop with Ctrl+C; the review database is discarded. This launcher clears
its disposable database on startup and must never target a production database.

Alternatively, start PostgreSQL with `docker compose up -d`, copy `.env.example` to
`.env`, configure the database and a random JWT secret, run `npm run db:migrate`,
then `npm run dev`. For production, set `NODE_ENV=production`, configure a stable
secret and HTTPS, run migrations, `npm run build`, then `npm start`.
Serve `apps/web/dist` through an HTTPS web server with SPA fallback to `index.html`
and proxy `/api` to the API. Set `APP_ORIGIN` to that exact public origin. The API
start command does not serve the SPA. Configure the single display currency with
`VITE_CURRENCY` (default `INR`, ISO 4217 code) before building; no conversion occurs.

Checks are `npm test`, `npm run test:unit`, `npm run typecheck`, `npm run lint`,
`npm run format:check`, `npm run build`, and the combined `npm run check`.
`npm run test:web` runs frontend behavior tests. Install a browser with
`npx playwright install chromium`, then run `npm run test:e2e` for real browser
journeys and accessibility checks. To use an installed Chrome in PowerShell:
`$env:PLAYWRIGHT_CHANNEL='chrome'; npm run test:e2e`. Browser tests manage the
disposable review server themselves. `npm run check` covers API and component
tests; browser journeys are a separate required CI step.

## Administrator setup

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (15-128 characters) in your terminal session.
With `npm run dev:local` running, use `npm run admin:create -- --local` from a second
terminal. For an external database, configure `DATABASE_URL` and run
`npm run admin:create`. Clear the password environment variable afterwards.
The command fails if the account already exists; it never silently promotes an
ordinary user or resets a password. Public registration always creates ordinary users.

## API usage and integration

The [OpenAPI contract](contracts/openapi.yaml) documents every required endpoint,
request, response and permission. All event and booking routes require the session
cookie obtained through login. The API uses exact decimal strings for money.
State-changing requests must send an `Origin` header equal to `APP_ORIGIN`, including
requests from API clients. Browser cookies are HttpOnly and SameSite=Lax; production
requires HTTPS and Secure cookies. Logout clears the browser cookie; previously
copied JWTs expire after 30 minutes rather than being centrally revoked.

The SPA calls relative `/api` URLs through a Vite development proxy and
a same-origin production proxy. That integration avoids cross-origin cookie handling.
Authentication failures return 401; permission/origin failures 403; invalid inputs
400; missing resources 404; business conflicts 409. The public health and readiness
routes are `/api/health` and `/api/ready`.

The frontend shows local times, converts inclusive date selections into the API's
exclusive upper boundary, and formats money with exact integer arithmetic. It
refreshes discovery/history after inventory mutations, clears user data on
logout/session expiry, and never automatically retries a booking mutation. The
API remains authoritative if availability or eligibility changes during a dialog.

Event deletion archives the event and preserves booking history. Inventory changes
use booking, cancellation and add-seats; metadata PUT cannot overwrite inventory.
Upcoming lists include sold-out events. See [decisions](docs/decisions.md) for the
timestamp, search, money and validation boundaries chosen where the assessment is silent.

## Test structure

HTTP tests exercise the real routes, services, queries and PostgreSQL together.
Unit tests cover isolated configuration and money rules. Concurrency tests hold a
real row lock and observe queued PostgreSQL sessions before releasing it; they do
not infer races from arbitrary sleeps. Database triggers inject write failures to
verify full transaction rollback. The API journey validates actual response bodies
against OpenAPI. Test databases are disposable and must end in `_test`.

`npm run check` includes coverage and a production build. HTML coverage is generated
under `coverage/`; CI writes the metrics to its job summary and attempts an optional,
time-limited artifact upload. Required quality checks remain blocking. See the [test report](docs/test-report.md)
and [requirement mapping](docs/requirements.md) for the current verified scope.

## Development process

Write a behavior test, observe the expected failure, implement it, then refactor.
Keep red and green commits, push a green branch head, and preserve the assessment's
development history. Required behavior is mapped to named tests rather than to a
coverage percentage alone. Never commit environment secrets or database files.

## My AI Usage

Tool: **OpenAI Codex**, accessed through the assessment's development chat and
local workspace. AI assistance was extensive: requirements analysis, architecture,
test strategy, scaffolding, test and application code, debugging, documentation,
and Git operations. This includes both the Express/PostgreSQL backend and React SPA.
Every AI-assisted commit includes an AI co-author trailer. Actual test commands
and results are retained under `docs/tdd-evidence/` and in the final test report.

### Workflow and reflection

I supplied the assessment and directed a backend-first approach with TDD and clean
code practices. Codex implemented feature-sized test-first increments, ran the
checks and helped investigate failures. AI accelerated scaffolding, test authoring
and frontend iteration. However, environment/authentication retries and large
outputs initially consumed more time and usage than I expected. I asked for
focused reads and tests, concise progress updates, and a change of approach when
repeated attempts stopped producing progress.

The useful part of the workflow was turning requirements into observable checks:
seat conflicts, exact totals, cancellation ownership, rollback and browser flows.
The limitation is that AI can generate both code and tests with the same mistaken
assumption. Contract validation, actual PostgreSQL, independent expected values,
coordinated concurrency tests, browser checks and requirement review provide
additional evidence. AI output still needs review; I need to be able to explain
and maintain the code rather than relying on the test count alone.

### Verification and concrete examples

AI-generated proposals are checked against the assessment and real execution.
Passing generated tests alone is not treated as proof of completeness: HTTP,
database constraints, independent expected values, concurrency and manual review
provide additional checks. The owner should review the implementation and be
ready to explain these decisions in the interview.

For the frontend, Codex wrote behavior tests before each feature, then the React
implementation. Nine authentication/API tests, twelve discovery/booking/money
tests, and six administration tests record genuine red/green runs. Browser tests
then verified the assembled app with real PostgreSQL. They exposed a missing
mobile sign-out label and missing dialog focus restoration; both were fixed with
the failing browser checks retained. One ambiguous test selector was corrected
without changing product behavior. MSW 3 also required its current option name and
checking fetch credentials at the original fetch boundary. Scaffolding, styling
and test infrastructure were not subjected to a test for every implementation
line. See [frontend decisions](docs/frontend.md) and the evidence report.

During this backend milestone, test-first implementation and final verification
identified and corrected missing JWT lifetime checks, placeholder-secret acceptance,
unsupported timestamp inputs, and an unhandled idle PostgreSQL connection error.
Refactoring then moved admin guards next to their handlers while the permission
tests stayed green. These concrete feedback loops helped improve the design and
exposed defects that a happy-path demo would have missed.

The complete user-visible conversation copy through its recorded capture point is
in [`prompts/openai-codex-complete-conversation.txt`](prompts/openai-codex-complete-conversation.txt).
It includes the planning, implementation, debugging, preview and submission
preparation messages, without summarizing or rewriting them. The native share
request did not complete, so the assessment's complete-copy fallback is used.
Only permitted credentials, personal information and local paths are redacted.
Hidden system/developer instructions and private reasoning are not public chat
messages and are excluded. Earlier interim captures remain for provenance.
See [`prompts/README.md`](prompts/README.md) for capture scope and attachments.

## Submission

Submission repository: <https://github.com/Ak-pd32/event-ticket-booking-system>.
The complete application is on `main`, preserving the test-first history.
Setup instructions, screenshots, test results and AI records are included.
The implementation CI result is linked in [the test report](docs/test-report.md).
No public live deployment is provided; deployment is optional. The local preview
is for local review. The Google Form must still be completed and submitted by
the candidate, with their current resume. [Form answer drafts](docs/submission-form.md)
are provided for review; they do not claim unverified professional experience.
