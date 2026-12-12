# Application verification report

Backend verified on 11 December 2026; full application regression verified on
12 December 2026 (Asia/Calcutta). The React SPA and real backend browser journeys
are complete. Deployment and final assessment submission remain separate tasks.

## Frontend and integration gate

`npm run check` passed after frontend integration: type checks for both workspaces,
React hook/backend lint, formatting, all 172 API/tooling tests with unchanged measured
coverage, all 27 frontend tests, and production builds for both applications.
The Vite bundle is approximately 332 kB JavaScript (103 kB gzip), excluding CSS.
Canonical output: `tdd-evidence/frontend-final-check.txt`.

`npm run test:e2e` passed six journeys: three on desktop Chromium and three with
Pixel 7 mobile emulation, using installed Chrome on Windows. These exercise the
actual React app, cookie authentication, Express API and disposable PostgreSQL 19.
Browser setup in CI installs Playwright Chromium. No application API was mocked.
Canonical output: `tdd-evidence/f4-browser-green.txt`.

| Stage                                                     | Recorded red                         | Green     |
| --------------------------------------------------------- | ------------------------------------ | --------- |
| F1 auth/session/API                                       | 9 failed                             | 9 passed  |
| F2 discovery, booking, history, cancellation, exact money | 12 failed                            | 12 passed |
| F3 administrator lifecycle                                | 5 failed, existing role guard passed | 6 passed  |
| F4 browser integration                                    | 5 failed, desktop admin passed       | 6 passed  |

Four additional cleanup tests failed first and then passed. Manual Ctrl+C
shutdown exposed a transient Windows lock while the database library deleted
temporary files. Tests cover ordered/idempotent shutdown, preserving persistent
data, path containment and preserving files on stop failure. The launcher now
owns deletion with bounded native file-lock retries; the dependency's automatic
deletion is disabled. Manual review shutdown was repeated without the exception.
The original 168 API cases and four new tooling cases total 172 tests.

F4 found missing accessible text on mobile sign-out and absent dialog focus
restoration. The red run also contained an ambiguous test locator, fixed by
scoping it to main navigation. An initial disposable seed-column mistake was
corrected before this recorded run and is not claimed as product TDD evidence.

The browser journeys verify registration, bad credentials, login, combined app
navigation, real filtered search, a two-ticket exact total, page reload/session
persistence, booking history, cancellation/seat restoration, logout, admin CRUD,
inventory additions, archive confirmation, sold-out buttons, keyboard Escape and
role guarding. Component tests additionally verify every filter parameter,
inclusive local-day conversion, fractional/over-limit quantities, seat conflicts,
empty/retry/error states, original prices, past/cancelled history and duplicate
event errors. Money tests preserve cents beyond the safe integer range.

Automated axe WCAG 2 A/AA and 2.1 AA checks found zero violations on the sampled
auth, discovery, booking/history, admin and dialog screens. Both viewports passed
horizontal overflow checks. Screenshots were visually inspected. These sampled
checks do not certify complete accessibility conformance. Frontend coverage
percentages were not measured; the API percentages below do not include React.
See the [screenshot gallery](screenshots/README.md) and [frontend decisions](frontend.md).

## Backend gate and measured coverage

Command: `npm run check`.

- TypeScript type checking: passed.
- ESLint: passed.
- Prettier: passed.
- Tests: 168 passed across 15 files; no required cases skipped.
- Production TypeScript build: passed.
- Environment: Windows, Node.js 22.19.0, npm 10.9.3, Vitest 5.1.2,
  real isolated PostgreSQL 19.

| Metric     | Result           |
| ---------- | ---------------- |
| Statements | 97.75% (305/312) |
| Branches   | 92.50% (111/120) |
| Functions  | 98.86% (87/88)   |
| Lines      | 98.31% (291/296) |

Coverage includes `apps/api/src/**/*.ts` except the server entrypoint. Tests,
CLI/setup scripts, dependencies and generated files are excluded from those
percentages. Entry-point startup and the local launcher are checked separately.
Coverage does not replace the explicit requirement assertions.

## Stage evidence

| Stage                                 | First recorded result                  | Verified result                          |
| ------------------------------------- | -------------------------------------- | ---------------------------------------- |
| B0 foundation                         | 9 failed, 2 existing safeguards passed | 11 passed                                |
| B1 authentication and permissions     | 28 failed                              | 28 passed                                |
| B2 event administration               | 32 failed, 1 safeguard passed          | 33 passed                                |
| B3 discovery/search                   | 24 failed                              | 24 passed                                |
| B4 booking                            | 16 failed, 2 safeguards passed         | 18 passed                                |
| B5 history/cancellation               | 13 failed, 1 safeguard passed          | 14 passed                                |
| B6 concurrency                        | Existing implementation already passed | 10 coordinated tests passed              |
| B6 security/configuration/admin setup | 7 failed, 10 existing checks passed    | 17 passed                                |
| B6 API journey                        | Existing implementation already passed | 1 full contract-validated journey passed |
| B6 validation boundaries              | 2 failed, 8 existing checks passed     | 10 passed                                |
| B6 connection lifecycle               | Unhandled-error regression failed      | 2 lifecycle/recovery tests passed        |

Original command outputs are retained under `docs/tdd-evidence/`. Import/bootstrap
errors were corrected before the recorded acceptance failures and are not counted
as TDD evidence. Verification tests that passed immediately were not made to fail
artificially. The final refactor moves admin guards beside their event handlers;
the unchanged permission/feature tests protect that behavior.

## Cross-feature and reliability checks

The API journey exercises all 11 assessment endpoints with real authentication
and PostgreSQL, validating actual success/error response bodies against OpenAPI.
It verifies historical prices, inventory changes and retained booking history.

Concurrency tests hold a real event lock and observe queued PostgreSQL sessions
before release. They cover last-seat competition, burst booking, double
cancellation, cancellation versus booking, seat additions, price edits, deletion,
and eligibility after waiting across the start time. A duplicate-code race is
also checked. Inventory conservation is asserted from database records.

Database triggers force booking inserts and seat restoration to fail. The tests
verify rollback of both records and inventory. Another test terminates an actual
idle PostgreSQL connection and verifies pool recovery and readiness.

The documented local launcher was started, stopped and restarted. Readiness,
registration, cookie login, session restoration, local administrator provisioning
and persistence of the same user ID/password across restart passed. Exactly the
two disposable smoke accounts were removed. Shutdown was rechecked after fixing
the observed idle-pool exception. The compiled production entrypoint was also
started against a fresh PostgreSQL instance and returned readiness 200.

## Continuous integration

[Application checks](https://github.com/Ak-pd32/event-ticket-booking-system/actions/workflows/backend.yml)
uses a fresh checkout, `npm ci` and a PostgreSQL 19 service on Linux. Type checks,
lint, formatting, API coverage tests, frontend behavior tests, production builds
and six real browser journeys are required checks.
Coverage metrics are written to the job summary. HTML artifact upload is optional
and limited to two minutes: an earlier run passed all quality checks but GitHub's
artifact finalization returned HTML instead of JSON and exhausted its retries.
This reporting failure must not hide the application check results.

The workflow's live run is the authority for its remote result; local results are
recorded above. The repository retains genuine test-first commits and AI trailers.

## Submission package

The public repository contains the full application on `main`, the test-first
history, setup instructions, desktop/mobile screenshots and this report. The
user-visible AI conversation is retained as a complete-copy fallback through its
recorded capture point under `prompts/`; earlier interim captures are retained.

[The implementation CI run](https://github.com/Ak-pd32/event-ticket-booking-system/actions/runs/48973480418)
passed all required checks on commit `a32598c`. Subsequent submission preparation
updates documentation and history records. Refer to the workflow for the latest
revision's result. No public live deployment is provided. The candidate must
review the AI reflection/form answers, upload their resume and submit the form.
