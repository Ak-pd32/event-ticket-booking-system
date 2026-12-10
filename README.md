# Event Ticket Booking System

A full-stack assessment application developed through small, test-first increments.
The backend uses TypeScript, Express and PostgreSQL. The planned SPA uses React,
HTML5 and Tailwind CSS. Backend and frontend completion are tracked separately.

## Current status

B0 foundation and B1 authentication are implemented and verified (39 passing tests).
Event and booking features, and the frontend, remain in progress.
See [requirements](docs/requirements.md), [decisions](docs/decisions.md), and the
[execution plan](docs/execution-plan.md).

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

Alternatively, start PostgreSQL with `docker compose up -d`, copy `.env.example` to
`.env`, configure the database and a random JWT secret, run `npm run db:migrate`,
then `npm run dev`. For production, set `NODE_ENV=production`, configure a stable
secret and HTTPS, run migrations, `npm run build`, then `npm start`.

Checks are `npm test`, `npm run test:unit`, `npm run typecheck`, `npm run lint`,
`npm run format:check`, `npm run build`, and the combined `npm run check`.

## Development process

Write a behavior test, observe the expected failure, implement it, then refactor.
Keep red and green commits, push a green branch head, and preserve the assessment's
development history. Required behavior is mapped to named tests rather than to a
coverage percentage alone. Never commit environment secrets or database files.

## My AI Usage

Tool: OpenAI Codex, accessed through this chat and the local development workspace.
Codex helped interpret the supplied assessment, plan the API and test strategy,
set up the repository, and write tests, application code and documentation.
Every AI-assisted commit includes an AI co-author trailer. Actual test commands
and results are retained under `docs/tdd-evidence/` and in the final test report.

AI-generated proposals are checked against the assessment and real execution.
Passing generated tests alone is not treated as proof of completeness: HTTP,
database constraints, independent expected values, concurrency and manual review
provide additional checks. The owner should review the implementation and be
ready to explain these decisions in the interview.

Original user-visible conversation records and export instructions belong in
`prompts/`. This section will be updated as implementation progresses. It is not
a substitute for the required full conversation history.

## Submission

Use either a public repository link or a Git bundle verified with
`git bundle verify`. Final delivery also requires screenshots, complete local
setup instructions, the test report and the original AI conversation history.
Deployment is optional. No submission or deployment has happened.
