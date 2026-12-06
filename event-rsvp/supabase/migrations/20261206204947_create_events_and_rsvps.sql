/*
# Create events and rsvps tables (single-tenant, no auth)

1. New Tables
- `events`
  - `id` (uuid, primary key)
  - `title` (text, not null)
  - `description` (text)
  - `starts_at` (timestamptz, not null) - event date/time
  - `location` (text, not null)
  - `capacity` (integer, not null, >= 1)
  - `created_at` (timestamp)
- `rsvps`
  - `id` (uuid, primary key)
  - `event_id` (uuid, foreign key to events, cascade delete)
  - `attendee_name` (text, not null)
  - `attendee_email` (text, not null)
  - `status` (text, not null, 'yes' or 'no')
  - `created_at` (timestamp)
  - unique constraint on (event_id, attendee_email) so the same email updates its RSVP per event

2. Security
- Enable RLS on both tables.
- Grant SELECT/INSERT/UPDATE/DELETE to anon + authenticated (no sign-in; shared public data).
- Four separate policies per table, all TO anon, authenticated.
- Index on rsvps.event_id for live count queries.
*/

CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL,
  location text NOT NULL,
  capacity integer NOT NULL CHECK (capacity >= 1),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rsvps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  attendee_name text NOT NULL,
  attendee_email text NOT NULL,
  status text NOT NULL CHECK (status IN ('yes', 'no')),
  created_at timestamptz DEFAULT now(),
  UNIQUE (event_id, attendee_email)
);

CREATE INDEX IF NOT EXISTS idx_rsvps_event_id ON rsvps(event_id);

ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE rsvps ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON events TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON rsvps TO anon, authenticated;

DROP POLICY IF EXISTS "events_select" ON events;
CREATE POLICY "events_select" ON events FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "events_insert" ON events;
CREATE POLICY "events_insert" ON events FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "events_update" ON events;
CREATE POLICY "events_update" ON events FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "events_delete" ON events;
CREATE POLICY "events_delete" ON events FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "rsvps_select" ON rsvps;
CREATE POLICY "rsvps_select" ON rsvps FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "rsvps_insert" ON rsvps;
CREATE POLICY "rsvps_insert" ON rsvps FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "rsvps_update" ON rsvps;
CREATE POLICY "rsvps_update" ON rsvps FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "rsvps_delete" ON rsvps;
CREATE POLICY "rsvps_delete" ON rsvps FOR DELETE
TO anon, authenticated USING (true);