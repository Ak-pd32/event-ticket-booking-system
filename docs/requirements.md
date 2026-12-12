# Requirement traceability

Backend and frontend requirements are verified against the named tests. The
submission package is prepared; candidate review and form submission remain.
Additional reliability safeguards are
identified separately from the assessment's mandatory features.

| ID        | Assessment requirement                                      | Primary tests                    | Status     |
| --------- | ----------------------------------------------------------- | -------------------------------- | ---------- |
| B0-01     | Persistent database, repeatable setup, migrations           | foundation.test.ts               | verified   |
| AUTH-01   | Register and log in                                         | auth.test.ts                     | verified   |
| AUTH-02   | Token-protected events and bookings                         | authorization.test.ts            | verified   |
| AUTH-03   | Admin-only create, update, delete, add seats                | authorization.test.ts            | verified   |
| EVT-01    | Required event fields and unique ID                         | events.test.ts                   | verified   |
| EVT-02    | Unique event code on create and update                      | events.test.ts                   | verified   |
| EVT-03    | Upcoming events                                             | discovery.test.ts                | verified   |
| EVT-04    | Name, venue, category, date and price search                | discovery.test.ts                | verified   |
| EVT-05    | Update/delete events and add seats                          | events.test.ts                   | verified   |
| BOOK-01   | Whole ticket quantity >= 1 and <= availability              | bookings.test.ts                 | verified   |
| BOOK-02   | Invalid requests preserve seats                             | bookings.test.ts                 | verified   |
| BOOK-03   | No booking past/started events                              | bookings.test.ts                 | verified   |
| BOOK-04   | User, event, quantity, historical price/total, time, status | bookings.test.ts                 | verified   |
| BOOK-05   | My Bookings contains only current user's bookings           | cancellations.test.ts            | verified   |
| CANCEL-01 | Owner only and before start                                 | cancellations.test.ts            | verified   |
| CANCEL-02 | Cancel status and exactly-once restoration                  | cancellations.test.ts            | verified   |
| TX-01     | Concurrent inventory changes and rollback                   | concurrency.test.ts              | verified   |
| FLOW-01   | APIs integrate across a complete customer/admin journey     | journey.test.ts                  | verified   |
| OPS-01    | Additional safeguard: controlled admin provisioning         | admin-cli.test.ts                | verified   |
| OPS-02    | Additional safeguard: idle connection recovery              | database-recovery.test.ts        | verified   |
| UI-01     | React, HTML5, CSS/Tailwind SPA                              | web production build             | verified   |
| UI-02     | Auth, dashboard, search/filter, quantity/disabled booking   | auth/events tests, journeys      | verified   |
| UI-03     | My Bookings, eligible cancellation, admin forms             | events/admin tests, journeys     | verified   |
| UI-04     | Attractive, responsive and usable design                    | desktop/mobile, axe, screenshots | verified   |
| PROC-01   | Test-first Red-Green-Refactor history                       | Git history and TDD evidence     | verified   |
| PROC-02   | Clean code, SOLID, meaningful names/documentation           | implementation review            | reviewed   |
| PROC-03   | Frequent descriptive Git commits                            | Git history                      | verified   |
| AI-01     | AI co-author on every assisted commit                       | Git trailers                     | verified   |
| AI-02     | My AI Usage and interview-ready reflection                  | README; candidate interview prep | documented |
| AI-03     | Complete original AI history under prompts/                 | full verbatim copy at capture    | captured   |
| DEL-01    | Fresh public repository or verified Git bundle              | public repository on main        | prepared   |
| DEL-02    | README setup, screenshots and test report                   | final delivery check             | prepared   |
| DEL-03    | Optional live deployment                                    | not provided                     | optional   |
