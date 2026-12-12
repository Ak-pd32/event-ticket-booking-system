# Implementation decisions

The assessment is the authority for mandatory behavior. The following defaults
resolve gaps in that assessment and can be changed with matching tests.

1. Event start is the cutoff: booking/cancellation require `now < startsAt`.
2. Discovery returns all upcoming, non-archived events, including sold-out events,
   ordered by start time and ID. Search is restricted to that same set.
3. Filters combine with AND. Name and venue are literal, case-insensitive partial
   matches. Category matches case-insensitively. Price boundaries are inclusive;
   dateFrom is inclusive and dateTo exclusive. Empty filters are invalid.
4. Event codes are trimmed and uppercased, unique even after archival. Emails are
   trimmed and lowercased. Categories are open strings, not a fixed enumeration.
5. Timestamps must have a timezone. Public amounts use decimal strings with at
   most two fractional digits; storage uses integer minor units. Prices may be
   zero. Monetary values and counts have documented safe numeric limits.
6. PUT replaces event metadata (code, name, venue, category, start and price).
   Inventory changes use booking, cancellation and add-seats only.
7. DELETE archives the event. History survives; new bookings are rejected.
   Owners can still cancel existing confirmed bookings before the start time.
8. An internal totalSeats counter supports the conservation invariant:
   available + tickets in confirmed bookings = total seats.
9. Public registration cannot assign roles. Passwords are hashed with Argon2id.
   JWT cookies are HttpOnly, SameSite=Lax and Secure in production. Browser
   mutations require the configured Origin; API clients send that Origin too.
   Session and logout routes are supporting additions to the required endpoints.
10. JWT sessions last 30 minutes. Logout clears the browser cookie; copied JWTs
    remain valid until expiry. There is no refresh-token or revocation service.
11. One configured currency is used for display. Currency conversion is outside
    the assessment. Existing booking prices never change with event prices.
12. Every inventory mutation locks the event first. Cancellation then locks the
    booking. Eligibility uses a clock sampled after lock acquisition.
13. Readiness reports database connectivity; liveness reports process health.
14. Tests use actual PostgreSQL, isolated data and controlled clocks. They do not
    depend on an external clock, arbitrary sleep or test execution order.
15. A ticket price is at most 1000000.00 and seat counts are at most 2147483647.
    Booking totals use BigInt and serialize as decimal strings, preserving exact
    values beyond JavaScript's safe-integer range.
16. Passwords contain 15-128 characters and are never silently trimmed. JWTs
    require subject, issuer, audience, issued-at and expiry; future issued-at
    times and tokens older than the session lifetime are rejected.
17. Timestamp offsets are within 14 hours; the resulting UTC year is 0001-9999.
    This rejects values unsupported by PostgreSQL or the public date contract at
    the HTTP boundary rather than surfacing a database error.
18. The React SPA uses a same-origin API proxy, cookie sessions and cached server
    data scoped by user. Inclusive local-date filters become the API's exclusive
    upper boundary. INR is the configurable default display currency, with exact
    decimal formatting and no conversion. See `frontend.md` for UI decisions.
