# Backend test evidence

`backend-final-check.txt` is the canonical final local gate: type checking, lint,
formatting, all 168 tests with measured coverage, and the production build.

`b0` through `b5` red/green files record observed acceptance failures before
feature implementation and passing outcomes afterwards. Existing safeguards can
already pass in a red run. Bootstrap mistakes are not counted as TDD evidence.

`b6-concurrency.txt` and `b6-journey.txt` verify behavior already developed through
earlier TDD cycles. They passed immediately; no artificial failure was introduced.
The B6 hardening, timestamp and pool-error red/green pairs record defects found
and corrected during final review. `backend-startup-smoke.txt` records actual
launcher startup/restart, controlled admin setup, persisted data, safe shutdown
and the compiled production entrypoint check.

`backend-pre-lifecycle-coverage.txt` is a historical 166-test snapshot taken
before the two connection lifecycle tests and final route refactor. It is not
the current coverage report. Earlier stage regression outputs are also retained
as historical evidence. Use `docs/test-report.md` for the current scope and results.
