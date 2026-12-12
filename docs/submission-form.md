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

I am most proud of the booking and cancellation flow in this assessment and the
AI-assisted development process behind it. I used OpenAI Codex for requirements
planning, test-first implementation, debugging and documentation. The resulting
flow uses database transactions and row locks to prevent overselling, preserves
historical prices and restores seats only once during cancellation. Its tests
exercise invalid requests, rollback and concurrent operations. I value the
combination of AI assistance and observable checks against the requirements.
Next I would add idempotent booking requests and integrate AI-powered event
search: an LLM could translate a request such as "a music event this weekend
under 1000" into supported filters. The backend would validate those filters and
remain authoritative for prices, availability and booking decisions.

## A feature works locally but fails for 1 in 20 production users with no errors

I would first define the failed outcome and collect affected examples, timestamps
and request IDs. I would compare successful and failed journeys by browser,
device, account state, app version and network conditions, adding logs and tracing
where visibility is missing. I would use an AI assistant to examine relevant code,
suggest hypotheses and help analyse sanitized logs, then verify its suggestions
with traces and reproducible tests. If the feature used an AI service, I would
also check provider rate limits, timeouts, model/prompt versions and invalid or
unexpected outputs. After reproducing the issue, I would write a regression test,
make the smallest fix and monitor the rollout. For serious impact, I would
consider a safe rollback while investigating.

## An unfamiliar language/framework with a three-day deadline: day one

On day one I would clarify the acceptance criteria, deadline and must-have scope.
I would use the official quickstart alongside an AI assistant to learn the core
concepts, explain unfamiliar code and generate small examples, checking its
suggestions against documentation and actual execution. I would then build a
small end-to-end slice, writing a behavior test before implementation and using
AI to help with scaffolding and debugging. If the task required AI integration,
I would start with one server-side model call, protected API credentials, validated
output, a timeout/fallback and a few representative evaluation cases. By the end
of the day I would have a working slice, tests, setup notes and commits, with the
largest risks identified for the remaining two days.

## Resume

Upload your current resume as a PDF or supported document. The form screenshot
allows one file, up to 100 MB. Check that your contact information and links are
current. No resume has been uploaded or submitted by this agent.
