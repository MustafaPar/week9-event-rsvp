# Project memory

## Product intent & audience

- Full-stack event RSVP app (vite-react): organizers create/manage events; visitors RSVP without sign-in.
- Key features: event CRUD, RSVP with capacity enforcement, live attendee counts, search, "Event full" handling.
- Correctness under concurrency and attendee privacy are explicit user priorities (user tests with concurrent requests).

## Brand personality & voice

- Friendly, clear error messaging; user-facing copy is plain-language (e.g. "This email has already responded to this event", "3 people are already attending; capacity can't be lower than 3").

## Visual design & UX direction

- Event page shows attendee names only — never emails.
- RSVP form surfaces server-returned messages inline (duplicate response, event full).
- Edit form surfaces DB validation errors as friendly inline messages with concrete numbers.
- Live counts/status visible to visitors.

## Decisions, constraints & rationale

- Capacity enforced in DB trigger with per-event row locking (`SELECT ... FOR UPDATE` on the event) — app-level checks alone allowed over-capacity under concurrent RSVPs.
- Capacity can never be lowered below the current count of "yes" RSVPs; rejected at DB level, mirrored with friendly UI message.
- No-auth model retained; privacy/integrity achieved via Postgres privileges instead:
  - Attendee email column hidden from anon role; API exposes only names, statuses, timestamps.
  - Direct writes to RSVPs blocked; all RSVP submissions go through a DB function that inserts new RSVPs but refuses to overwrite an existing one for the same email.
- Known accepted trade-off: attendees cannot change their RSVP (no edit-link mechanism yet).
- DB changes ship as new migrations rather than editing earlier ones.

## Open questions & assumptions

- Whether users should later be able to change their own RSVP via a private edit-link mechanism (user hinted interest; not requested yet).
- Assumed Supabase-style Postgres with anon/authenticated roles and RLS/privilege model.