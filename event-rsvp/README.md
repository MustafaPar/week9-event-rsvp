# Event RSVP

A small Event RSVP app. Organizers create, edit and delete events (title, description, date and
time, location, capacity). Visitors answer `yes` or `no` with their name and email. Capacity is
enforced: once an event is full, new `yes` answers are refused and the page shows "Event full".
Every event shows how many people answered `yes` against its capacity.

The app was generated with [bolt.new](https://bolt.new/), then reviewed and fixed. The repository's
[`writeup.md`](../writeup.md) explains what changed and why.

**Stack:** React 18, TypeScript, Vite 7 and Tailwind CSS in the browser, with
[Supabase](https://supabase.com/) (Postgres) for storage. The rules that must hold for every visitor
live in the database:
- capacity, enforced by a trigger with a row lock;
- a capacity floor, so capacity cannot drop below the number of `yes` answers;
- an RSVP function that refuses to overwrite an existing answer;
- column grants that keep attendee emails private.

## Prerequisites

- **Node.js** 20.19+ or 22.12+ (Vite 7 requirement; tested with Node 24.14.1 and npm 11.11.0)
- **A Supabase project.** The free tier is enough. bolt.new creates one for you ("Bolt Database").
  If you run the app outside Bolt, create your own project at https://supabase.com/.

## Environment

Copy the example file and fill in your project's values:

```bash
cp .env.example .env
```

| Variable | Where to find it |
|---|---|
| `VITE_SUPABASE_URL` | Supabase dashboard, Project Settings → API → Project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase dashboard, Project Settings → API → `anon` public key |

`.env` is git-ignored, so never commit it.

The anon key is meant for browser code and anyone using the app can see it. The database therefore
must not trust the client, which is why its permissions are set up as described in Stack.

## Database setup (only for your own Supabase project)

The schema is in [`supabase/migrations/`](supabase/migrations/). Apply the files **in filename
order**, using either of these:

- **Supabase CLI:**
  ```bash
  supabase link --project-ref <your-project-ref>
  supabase db push
  ```
- **SQL Editor:** in the Supabase dashboard, paste and run each file in order.

Skip this step if you use the project's Bolt Database, because Bolt has already applied the
migrations.

## Install and run

```bash
npm install
npm run dev          # http://localhost:5173 (Vite prints the exact URL)
```

## Checks and production build

```bash
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm run build        # production bundle in dist/
npm run preview      # serve dist/ locally
```

## Behaviour probes

`scripts/` contains two Node scripts. Each talks to the database through the same public client
the browser uses, and they reproduce the issues described in the writeup:
- `probe-issues.mjs` targets the generated version 1;
- `probe-v2.mjs` targets version 2 and later.

They create temporary events, then delete them.

```bash
node --env-file=.env scripts/probe-v2.mjs
```

## Notes and limitations

- **No sign-in.** Every visitor can create, edit and delete events.
- **RSVPs cannot be changed.** One RSVP is allowed per email per event, and it cannot be changed
  later. This prevents one visitor from overwriting another's answer.
- **Dates are only checked in the browser.** The form rejects past dates and RSVPs close once an
  event has started, but the database does not enforce either rule.
- **Routing uses URL hashes** (`#/new`, `#/events/<id>`), so the built app works on any static host
  without server rewrites.
