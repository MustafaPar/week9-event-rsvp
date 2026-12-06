/*
# Enforce event capacity server-side

1. New Functions
- `enforce_rsvp_capacity()` (plpgsql trigger function): before a new `yes` RSVP is
  inserted (or an existing RSVP is changed to `yes`), counts confirmed "yes" RSVPs
  for that event. If the event is already at capacity, raises a friendly error:
  "Event full: no more yes RSVPs can be accepted."

2. Modified Tables
- `rsvps`: adds a BEFORE INSERT OR UPDATE trigger `rsvp_capacity_check` that runs
  the function above.

3. Security
- The trigger applies to all roles, so capacity is enforced at the database level
  even if multiple visitors submit at the same time.
- Function is SECURITY INVOKER (runs under caller permissions) and runs for
  every role, which is required for trigger functions.
*/

CREATE OR REPLACE FUNCTION enforce_rsvp_capacity()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  confirmed integer;
  cap integer;
BEGIN
  IF NEW.status = 'yes' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'yes') THEN
    SELECT capacity INTO cap FROM events WHERE id = NEW.event_id;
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