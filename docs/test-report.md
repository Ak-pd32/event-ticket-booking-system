# Backend verification report

Verified on 11 December 2026 (Asia/Calcutta). This report covers B0-B6 of the
backend. The React frontend, browser journeys, screenshots, deployment and final
assessment submission are separate milestones.

## Final local gate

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

[Backend checks](https://github.com/Ak-pd32/event-ticket-booking-system/actions/workflows/backend.yml)
uses a fresh checkout, `npm ci` and a PostgreSQL 19 service on Linux. Type checks,
lint, formatting, coverage tests and production builds are required checks.
Coverage metrics are written to the job summary. HTML artifact upload is optional
and limited to two minutes: an earlier run passed all quality checks but GitHub's
artifact finalization returned HTML instead of JSON and exhausted its retries.
This reporting failure must not hide the application check results.

The workflow's live run is the authority for its remote result; local results are
recorded above. The repository retains genuine test-first commits and AI trailers.

## Remaining project delivery work

Build and verify the React SPA against this API; perform responsive/accessibility
and complete browser-flow checks; capture screenshots; refresh the complete
original AI conversation history after all sessions finish; then prepare the
public repository or verified Git bundle. Deployment remains optional.
