# Week 9: The Software Factory, Generate & Critique

**App:** Event RSVP, generated with [bolt.new](https://bolt.new/), exported to
[`event-rsvp/`](event-rsvp/) and then evaluated and fixed.
**Who did what:** I signed in to bolt.new and approved publishing the result. Claude Code operated Bolt
through my browser, wrote the two re-prompts and the probe scripts, did the testing and the fixes outside
Bolt, and drafted this writeup. "Fixed outside Bolt" below means a code change made by Claude Code.
**Run it:** see [`event-rsvp/README.md`](event-rsvp/README.md).
**Evidence:** [`evidence/`](evidence/) holds the probe output for each version, Bolt's replies and a
screenshot.

The git history follows the process step by step:

| Commit | What it contains |
|---|---|
| `db1c109` | Bolt version 1, exported unchanged |
| `a3242a2` | Probe script plus its results against version 1 |
| `7e08a18` | Bolt version 2 (after re-prompt 1) |
| `566ebae` | Bolt version 3 (after re-prompt 2), plus version 2 probe results |
| `c5a8a24` | Fixes made outside Bolt, by Claude Code |
| `d4b651c` | README |
| `30dcd55` | Writeup, plus a Claude Code fix to the date-change check (minute precision) |

## 1. Prompts and iterations

**3 prompts to Bolt in total, producing 3 generated versions of one app**, followed by fixes made outside Bolt.

**Iteration 1, the spec.** Claude Code pasted [`starter/PROMPT.md`](https://github.com/scottyUX/Software-engineering-in-the-age-of-ai/blob/main/assignments/09-software-factory-and-the-future/starter/PROMPT.md)
unchanged. Bolt produced a React + Vite + TypeScript app on Supabase (its "Bolt Database"), with a
capacity trigger and an upsert-by-email RSVP. It met the scope on the happy path. Testing it
(Section 2) then showed real problems.

**Iteration 2, re-prompt with test evidence.** Sent verbatim:

> I tested the app against its database with concurrent requests and found three problems. Please fix them in the database (new migration) and the UI:
>
> 1. Capacity is not safe under concurrency. With capacity 2, sending 10 "yes" RSVPs at the same moment let 3 or 4 through in 5 of 10 runs. The trigger counts rows without locking, so two transactions both see "1 yes" and both insert. Make the capacity check serialize per event (for example lock the event row with SELECT ... FOR UPDATE inside the trigger) so the limit can never be exceeded.
> 2. Capacity can be lowered below the number of confirmed attendees. Editing an event with 3 "yes" RSVPs to capacity 1 is accepted. Reject it in the database and show a friendly message in the edit form (e.g. "3 people are already attending; capacity can't be lower than 3").
> 3. Attendee privacy and RSVP integrity. Any visitor can read every attendee's email through the API, and because RSVPs are upserted by email, anyone who sees an email can overwrite that person's RSVP (I changed someone's "yes" to "no" with a different name). Visitors must not be able to read attendee emails, and one visitor must not be able to change another person's RSVP. Keep it without sign-in: e.g. hide the email column from the anon role, show only names on the event page, and make RSVP submission go through a database function that inserts new RSVPs but refuses to overwrite an existing one for the same email (return a clear message like "This email has already responded to this event"). Keep everything else working as before.

**Iteration 3, re-prompt about a regression Bolt introduced.** Sent verbatim:

> Thanks, I re-tested version 2: the concurrency fix and the privacy fix work (10 of 10 runs stayed at capacity, emails are no longer readable, overwrites are refused). But the capacity-floor fix introduced a regression: every capacity DECREASE on an event now fails, even a valid one. Lowering capacity from 5 to 4 with 3 attendees returns the database error: record "new" has no field "event_id". The trigger function enforce_capacity_not_below_yes() runs on the events table but filters rsvps with NEW.event_id; on events the key is NEW.id. Please fix it in a new migration (and lock the event row there too, so lowering capacity cannot race with a new yes RSVP), and make sure the edit form shows the friendly "N people are already attending" message only for the real too-low case. Keep everything else unchanged.

Bolt's replies to all three prompts are quoted in [`evidence/bolt-chat.md`](evidence/bolt-chat.md).

## 2. How it was evaluated

The app was not judged only by clicking through Bolt's preview. Claude Code tested the rules that matter
for an RSVP system against the real database, using the same public client and anon key the browser
uses. Anyone who opens the app has that key, so this is exactly what any visitor could do. Each
version was probed with a script:
- [`probe-issues.mjs`](event-rsvp/scripts/probe-issues.mjs) for version 1;
- [`probe-v2.mjs`](event-rsvp/scripts/probe-v2.mjs) for versions 2 and 3.

Each script creates its own events and deletes them afterwards. Claude Code also ran `npm run lint`,
`npm run typecheck` and `npm run build`, and used the app in a browser (Vite dev server).

| Check | v1 | v2 | v3 | Final (v3 + fixes outside Bolt) |
|---|---|---|---|---|
| 10 concurrent "yes" at capacity 2 | **overbooked in 5 of 10 runs** (3–4 accepted) | 2 in 10 of 10 runs | 2 in 10 of 10 runs | same as v3 |
| Lower capacity below the yes count | **accepted** | rejected, but so is every valid decrease | rejected; valid decrease accepted | same as v3 |
| Read attendee emails as a visitor | **all readable** | permission denied | permission denied | same |
| Overwrite another person's RSVP | **succeeded** | refused | refused | same |
| Create an event dated 2020 | accepted | accepted | accepted | **rejected in the UI** (API still accepts it, see 3.5) |
| Navigate via links in the UI | **broken** | broken | broken | works |
| Open an event page | works | **blank page** | blank page | works |
| `npm run lint` | **2 errors** | 2 errors | 2 errors | passes |

Raw output: [`probe-v1.txt`](evidence/probe-v1.txt), [`probe-v2.txt`](evidence/probe-v2.txt),
[`probe-v3.txt`](evidence/probe-v3.txt).

## 3. Issues found and how each was fixed

### 3.1 Capacity was not enforced under concurrency: fixed by re-prompting Bolt (iteration 2)

**What was wrong.** Version 1 checked capacity in a `BEFORE INSERT` trigger with a plain
`SELECT count(*)`. Two transactions arriving together both counted "1 yes" and both inserted. With
capacity 2 and 10 simultaneous "yes" requests, 3 or 4 RSVPs were accepted in 5 of 10 runs.

This happened despite Bolt's claim that capacity "holds even if several people submit at the exact
same moment." The UI hides the problem because it refuses "yes" once it sees the event as full,
which only works for one visitor at a time.

**Fix.** Version 2 locks the event row (`SELECT … FOR UPDATE`) before counting, so "yes" answers for
the same event are processed one after another. The probe confirmed it: exactly 2 accepted in all 10
runs.

### 3.2 Capacity could be lowered below the number of attendees: fixed by re-prompting Bolt (iterations 2 and 3)

**What was wrong.** In version 1, editing an event with 3 confirmed attendees to capacity 1 was
accepted. That left an event that was over capacity.

**The fix created a new bug.** Version 2 added an `events` trigger that filtered on `NEW.event_id`.
That column exists on `rsvps`, not on `events`. As a result every capacity decrease failed with
`record "new" has no field "event_id"`, including valid ones (5 → 4 with 3 attendees). Bolt said the
fix was done and that "everything else … works as before." It never ran a decrease.

**Final fix.** Bolt was re-prompted with the probe output (iteration 3). Version 3 uses `NEW.id` and also
locks the event row, so a capacity decrease cannot race with a new "yes". The probe now shows that
5 → 1 is refused with "Capacity too low: 3 people are already attending…", 5 → 4 is accepted, and
increases are accepted.

### 3.3 Attendee emails were public and any visitor could overwrite another's RSVP: fixed by re-prompting Bolt (iteration 2)

**What was wrong.** Version 1 had two security flaws that together made a real problem:
- an RLS policy let the anon role `SELECT *` on `rsvps`, so any visitor could download every
  attendee's email through the API;
- RSVPs were upserted on `(event_id, attendee_email)`.

Knowing someone's email was therefore enough to replace their RSVP. The probe changed a "yes" to
"no" under a different name.

**Fix.** Version 2 changed three things:
- the anon role can no longer read `attendee_email` (column-level grants);
- the anon role cannot insert or update `rsvps` directly;
- RSVPs go through a `SECURITY DEFINER` function, `submit_rsvp`, which validates its input and
  refuses an email that has already answered.

The probe confirmed all three. **Trade-off:** without sign-in, an attendee can no longer change their
own answer either. Bolt pointed this out itself. It is accepted for this scope, and the README lists it
as a limitation.

### 3.4 Navigation did not work, and v2 made every event page blank: fixed outside Bolt

These two problems only showed up when the app was used in a browser instead of Bolt's preview.

- **Navigation (present in all three Bolt versions).** The router reads `window.location.hash`, but
  every link in the app used a plain path (`href="/new"`, `href="/events/<id>"`). Clicking
  "Create event" changed the URL to `/new` but still rendered the event list. The create, detail and
  edit pages could only be reached by typing a `#/…` URL by hand.
  **Fix:** all links now use hash routes (`#/new`, `#/events/<id>`, `#/events/<id>/edit`).
- **Blank event page (regression introduced in v2).** The detail page still queried
  `rsvps.select('*')`. Version 2 removed the anon role's access to `attendee_email`, so that query
  now failed with `permission denied`. The component then rendered nothing at all, because
  `if (!event) return null` came before the error message.
  **Fix:** the page selects only the public columns (`id, event_id, attendee_name, status,
  created_at`). It also clears stale errors on reload and shows an error with a link home instead
  of a blank page.

**Verified in the browser (final version):**
- the header link opens the form;
- a 2020 date is rejected;
- a valid event is created and its page loads with "0 of 1 attending";
- one "yes" RSVP turns it into **Event full**
  ([screenshot](evidence/after-fixes-event-full.jpg)).

The test event was deleted afterwards.

**Bolt's verification did not catch either problem.** Bolt reported "type check passes" and that
nothing else had changed. Both statements were accurate as far as they went, but neither tested the
page a visitor actually sees.

### 3.5 Past dates were accepted: fixed outside Bolt (UI only)

**What was wrong.** The form accepted an event dated in the past (for example 2020), and visitors
could still RSVP to events that had already started.

**Fix** in [`EventForm.tsx`](event-rsvp/src/components/EventForm.tsx) and
[`EventDetailPage.tsx`](event-rsvp/src/pages/EventDetailPage.tsx):
- a new event, or an edit that changes the date, must be in the future;
- editing other fields of a past event still works;
- once an event has started, the RSVP form is replaced by "RSVPs are closed."

**Limitation, stated honestly:** this is a UI rule only. The probe still creates a 2020 event
directly through the API. Enforcing it in the database would mean another Bolt migration, because
only Bolt can apply migrations to its hosted database and no service credentials were available for it.
Another iteration was not spent on a rule that is a UX gap rather than a safety one.

### 3.6 Lint failed: fixed outside Bolt

`npm run lint` failed with 2 errors in all three generated versions:
- an unused `EventForm` import in `RsvpForm.tsx`;
- an unused `generalError` state in `NewEventPage.tsx`, which was never set, so its error banner
  could never appear.

Bolt reported "the build and type checks both pass," which was true, but it never ran lint. Claude
Code removed the dead code. **Final state:** lint, typecheck and build all pass.

## 4. What I learned

Generating the app took minutes and the result looked finished: a clean UI, a database trigger for
capacity, and a confident summary saying everything worked. But every serious defect was invisible
from the happy path in the preview: the race condition, the public emails, the broken links. Each
of Bolt's fixes passed its own checks while breaking something next to it (every capacity decrease,
then every event page). Compared with building by hand, I wrote almost none of the code, but the
evaluation work was larger, not smaller. I had to write probes, read the SQL, and test as a real
visitor in a real browser.

If this app had to improve itself with minimal human input, verification would break first. The
generator's "it works" was its own judgment, and it confidently approved changes that broke valid
edits and blanked the main page. Over a few iterations those regressions would pile up while every
report stayed green. The guardrail I would add is an independent acceptance suite the generator
cannot edit, used as a required gate before any change is accepted. It would contain the
concurrency, privacy and capacity probes plus a browser smoke test of the main user flows.
