# Application execution plan

Implement one observable behavior at a time. First write and run its failing test;
then implement the minimal behavior, rerun affected tests and refactor. HTTP tests
exercise real routing, validation, security, services and PostgreSQL together.
Unit tests isolate nontrivial money/time rules. Repository and transaction tests
use real PostgreSQL; concurrency tests use separate database connections.

B0-B6 are complete for the backend. The final backend gate has 168 passing tests;
the frontend now adds 27 behavior tests and six desktop/mobile browser journeys.
Screenshots and submission documentation are prepared; the candidate's form
submission remains pending. See `test-report.md`
for measured coverage and verification scope.

| Stage | Work                                                               | Gate                                                             |
| ----- | ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| B0    | Contracts, requirements, migrations, runner, CI, evidence workflow | Fresh schema, real DB, health/readiness and contract checks      |
| B1    | Registration, login, JWT, roles, origin protection                 | Auth cases and all protected route checks                        |
| B2    | Event CRUD and add seats                                           | Fields, uniqueness, invalid/no-mutation cases, admin permissions |
| B3    | Upcoming events and all filters                                    | Boundaries, combined filters, literal search, invalid ranges     |
| B4    | Booking with stored prices and transactions                        | Quantities, time, totals, persistence and rollback               |
| B5    | My Bookings and cancellation                                       | Ownership, history, cutoff and exactly-once restoration          |
| B6    | API journey and concurrent mutations                               | Conservation, no overselling, races and rollback                 |
| F1    | Responsive shell, session and authentication                       | Nine red/green behavior tests                                    |
| F2    | Discovery, booking, history and cancellation                       | Twelve red/green behavior tests                                  |
| F3    | Administrator event and inventory management                       | Six red/green behavior tests                                     |
| F4    | Real backend integration, mobile, keyboard and WCAG checks         | Six desktop/mobile browser journeys; focus/label fixes           |

Critical cases: duplicate codes on create/update; missing/zero/negative/fractional/
string/overflowing counts; booking all remaining seats; insufficient seats without
mutation; exact start-time cutoff; stored original prices; ownership; repeat and
concurrent cancellation; booking versus adding seats, price changes and deletion;
insert/update failures rolling back all effects. Exercise a full admin/customer
journey before declaring the backend complete.

A feature is done only after its contract, permissions, happy path, failures,
database effects, integration and relevant races are verified. No required test
may be skipped. Run type checks, lint, formatting, regression tests and builds at
feature gates. Coverage is evidence, not a replacement for requirement mapping.

Preserve genuine red/green commits and a green branch head for publication. Add
AI co-author trailers and maintain README AI usage records throughout. Capture
original conversation history while available. Final delivery needs fresh-checkout
verification, screenshots, actual test reports and a public repo or verified bundle.
