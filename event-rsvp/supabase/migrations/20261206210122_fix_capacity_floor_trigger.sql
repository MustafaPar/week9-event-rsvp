/*
# Fix capacity-floor trigger: use NEW.id and lock the event row

1. Modified Functions
- `enforce_capacity_not_below_yes()` (trigger on events, BEFORE UPDATE): fixed a bug
  where the function referenced NEW.event_id — a column that exists on rsvps, not on
  events. On events the primary key is NEW.id, so every capacity decrease raised
  'record "new" has no field "event_id"' instead of running the attendee-count check.
  The function now also locks the event row with SELECT ... FOR UPDATE before
  counting confirmed "yes" RSVPs, so lowering capacity cannot race with a concurrent
  "yes" RSVP: either the RSVP commits first (the count includes it and a too-low
  capacity is rejected) or the capacity change commits first (the RSVP then sees the
  new capacity and is blocked if it would exceed it).

2. Security changes
- None. Table privileges, RLS policies, and the submit_rsvp function are unchanged.

3. Notes
- The trigger is recreated idempotently (DROP TRIGGER IF EXISTS first).
- The error message stays: 'Capacity too low: % people are already attending;
  capacity can''t be lower than %.' so the edit form's friendly message keeps working.
*/

CREATE OR REPLACE FUNCTION enforce_capacity_not_below_yes()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  confirmed integer;
BEGIN
  IF NEW.capacity < OLD.capacity THEN
    -- Lock this event row so a concurrent "yes" RSVP either commits before
    -- this count (and is included) or waits until the capacity change lands.
    PERFORM 1 FROM events WHERE id = NEW.id FOR UPDATE;
    SELECT count(*) INTO confirmed
    FROM rsvps
    WHERE event_id = NEW.id AND status = 'yes';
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