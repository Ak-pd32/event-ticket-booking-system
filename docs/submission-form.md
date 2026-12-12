# Assessment submission form drafts

Review these answers before pasting them. The technical answers describe this
project or a proposed approach; they do not invent professional experience.
The candidate is responsible for confirming that the wording reflects their
understanding and for uploading the correct resume and submitting the form.

## GitHub Profile Link

https://github.com/Ak-pd32

## Assessment Submission Link

https://github.com/Ak-pd32/event-ticket-booking-system

## Any Other Relevant Link

https://github.com/Ak-pd32/event-ticket-booking-system/blob/main/docs/test-report.md

This is supporting test evidence. There is no public demo deployment. The field
is optional, so it can also be left blank. A localhost URL is not a hosted demo.

## Work I am proud of, and what I would improve

https://github.com/Ak-pd32/event-ticket-booking-system/blob/main/apps/api/src/bookings/service.ts

I am most proud of the booking and cancellation flow in this assessment, developed
with OpenAI Codex assistance. A booking updates inventory and saves its record in
one database transaction. Event row locks prevent overselling, historical prices
are preserved, and cancellation checks ownership and returns seats only once.
The tests cover invalid quantities, time boundaries, rollback and concurrent
requests. I value this because correctness is checked when operations fail or
compete, as well as when they succeed. Next I would add request idempotency so a
retry after a network timeout cannot create a second booking, and improve
production tracing and operational metrics.

## A feature works locally but fails for 1 in 20 production users with no errors

I would first define what failure means and collect a few affected examples,
timestamps and request IDs. I would compare successful and failed journeys by
browser, device, account state, app version, region and rollout time. I would add
privacy-conscious frontend/server logs and tracing around the failing steps,
including response status, timing and relevant state changes. I would then test
specific hypotheses such as expired sessions, slow networks, stale caches,
concurrent requests or timezone differences in a production-like environment.
Once reproduced, I would write a regression test, make the smallest fix and
monitor its rollout. If impact were serious, I would consider a safe rollback
while investigating.

## An unfamiliar language/framework with a three-day deadline: day one

On the first day I would clarify the required outcome, acceptance criteria and
must-have scope. I would use the official quickstart to get the project, build
and test commands running, then learn the language/framework concepts needed for
the main workflow. By midday I would aim to build a small end-to-end slice with
real input and output, writing a behavior test before its implementation. In the
afternoon I would add essential validation and error handling, document setup,
and commit the working slice. I would identify the largest remaining risks and
plan day two for core functionality and day three for integration, testing and
delivery. If blocked, I would ask a focused question early.

## Resume

Upload your current resume as a PDF or supported document. The form screenshot
allows one file, up to 100 MB. Check that your contact information and links are
current. No resume has been uploaded or submitted by this agent.
