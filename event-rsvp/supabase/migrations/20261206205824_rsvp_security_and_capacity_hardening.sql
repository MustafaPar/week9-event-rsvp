/*
# Concurrency-safe capacity, capacity floor, and RSVP privacy/integrity

1. Modified Functions
- `enforce_rsvp_capacity()` (trigger on rsvps): now locks the parent event row
  with SELECT ... FOR UPDATE before counting confirmed "yes" RSVPs. This serializes
  concurrent submissions per event so the count can never be exceeded, even when
  many "yes" RSVPs arrive at the same moment.

2. New Functions
- `enforce_capacity_not_below_yes()` (trigger on events, BEFORE UPDATE): when the
  organizer lowers capacity, rejects the change if it would fall below the number
  of confirmed "yes" RSVPs, with a message naming the current attendee count.
- `submit_rsvp(p_event_id, p_attendee_name, p_attendee_email, p_status)` (SECURITY
  DEFINER): the only way clients can create an RSVP. Validates name, email and
  status; refuses to overwrite an existing response for the same email with
  "This email has already responded to this event."; capacity is still enforced
  by the trigger. EXECUTE granted to anon + authenticated (no sign-in app),
  revoked from PUBLIC.

3. Security changes (rsvps table)
- REVOKE SELECT from anon/authenticated, then GRANT SELECT only on the safe
  columns (id, event_id, attendee_name, status, created_at) — attendee_email is
  no longer readable through the API.
- REVOKE INSERT/UPDATE/DELETE on rsvps from anon/authenticated: RSVP writes must
  go through submit_rsvp, so one visitor cannot change another person's response.
- Events table unchanged: anonymous visitors can still create/edit/delete events.

4. Notes
- The unique constraint on (event_id, attendee_email) remains as a final safety
  net against duplicate responses.
- Both triggers are recreated idempotently (DROP TRIGGER IF EXISTS first).
*/

-- 1. Concurrency-safe capacity check: lock the event row before counting.
CREATE OR REPLACE FUNCTION enforce_rsvp_capacity()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  confirmed integer;
  cap integer;
BEGIN
  IF NEW.status = 'yes' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'yes') THEN
    -- Lock the event row so concurrent submissions for the same event
    -- are serialized and each sees the committed count of the previous one.
    SELECT capacity INTO cap FROM events WHERE id = NEW.event_id FOR UPDATE;
    SELECT count(*) INTO confirmed
    FROM rsvps
    WHERE event_id = NEW.event_id
      AND status = 'yes'
      AND id <> NEW.id;
    IF confirmed >= cap THEN
      RAISE EXCEPTION 'Event full: no more yes RSVPs can be accepted.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS rsvp_capacity_check ON rsvps;
CREATE TRIGGER rsvp_capacity_check
BEFORE INSERT OR UPDATE ON rsvps
FOR EACH ROW EXECUTE FUNCTION enforce_rsvp_capacity();

-- 2. Reject lowering capacity below the number of confirmed attendees.
CREATE OR REPLACE FUNCTION enforce_capacity_not_below_yes()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  confirmed integer;
BEGIN
  IF NEW.capacity < OLD.capacity THEN
    SELECT count(*) INTO confirmed
    FROM rsvps
    WHERE event_id = NEW.event_id AND status = 'yes';
    IF NEW.capacity < confirmed THEN
      RAISE EXCEPTION 'Capacity too low: % people are already attending; capacity can''t be lower than %.', confirmed, confirmed;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS events_capacity_floor_check ON events;
CREATE TRIGGER events_capacity_floor_check
BEFORE UPDATE ON events
FOR EACH ROW EXECUTE FUNCTION enforce_capacity_not_below_yes();

-- 3. Privileged RSVP submission function.
CREATE OR REPLACE FUNCTION submit_rsvp(
  p_event_id uuid,
  p_attendee_name text,
  p_attendee_email text,
  p_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing uuid;
BEGIN
  IF p_attendee_name IS NULL OR btrim(p_attendee_name) = '' THEN
    RAISE EXCEPTION 'Name is required.';
  END IF;
  IF p_attendee_email IS NULL
     OR p_attendee_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'Please enter a valid email address.';
  END IF;
  IF p_status NOT IN ('yes', 'no') THEN
    RAISE EXCEPTION 'Invalid RSVP status.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM events WHERE id = p_event_id) THEN
    RAISE EXCEPTION 'Event not found.';
  END IF;

  SELECT id INTO v_existing
  FROM rsvps
  WHERE event_id = p_event_id
    AND attendee_email = lower(btrim(p_attendee_email));
  IF v_existing IS NOT NULL THEN
    RAISE EXCEPTION 'This email has already responded to this event.';
  END IF;

  INSERT INTO rsvps (event_id, attendee_name, attendee_email, status)
  VALUES (p_event_id, btrim(p_attendee_name), lower(btrim(p_attendee_email)), p_status);
END;
$$;

REVOKE EXECUTE ON FUNCTION submit_rsvp(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION submit_rsvp(uuid, text, text, text) TO anon, authenticated;

-- 4. Lock down direct rsvps access: hide email, block all direct writes.
REVOKE SELECT ON rsvps FROM anon, authenticated;
GRANT SELECT (id, event_id, attendee_name, status, created_at) ON rsvps TO anon, authenticated;

REVOKE INSERT, UPDATE, DELETE ON rsvps FROM anon, authenticated;