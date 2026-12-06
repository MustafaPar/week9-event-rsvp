// Reproduces the issues found in the Bolt-generated app against its real database.
// Uses the same public client (anon key) as the browser app, so anything this script
// can do, any visitor can do.
// Run from event-rsvp/:  node --env-file=.env scripts/probe-issues.mjs
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
const tag = `probe-${Date.now()}`;
const log = (...a) => console.log(...a);

async function yesCount(eventId) {
  const { count } = await supabase
    .from('rsvps')
    .select('*', { count: 'exact', head: true })
    .eq('event_id', eventId)
    .eq('status', 'yes');
  return count;
}

async function createEvent(fields) {
  const { data, error } = await supabase
    .from('events')
    .insert({ title: tag, location: 'Probe Hall', description: '', ...fields })
    .select()
    .single();
  if (error) throw error;
  return data;
}

const created = [];
try {
  // 1. Capacity under concurrent "yes" RSVPs.
  const ev = await createEvent({ starts_at: '2027-03-01T18:00:00Z', capacity: 2 });
  created.push(ev.id);
  const results = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      supabase.from('rsvps').insert({
        event_id: ev.id,
        attendee_name: `Guest ${i}`,
        attendee_email: `guest${i}@example.com`,
        status: 'yes',
      })
    )
  );
  const accepted = results.filter((r) => !r.error).length;
  log(`[race] capacity=2, 10 concurrent yes RSVPs -> accepted=${accepted}, yes rows now=${await yesCount(ev.id)}`);

  // 2. Capacity can be lowered below the number of confirmed attendees.
  const before = await yesCount(ev.id);
  const { error: capErr } = await supabase.from('events').update({ capacity: 1 }).eq('id', ev.id);
  log(`[capacity-edit] yes=${before}, set capacity=1 -> error=${capErr?.message ?? 'none (accepted)'}`);

  // 3. Anyone can read attendee emails and overwrite another person's RSVP.
  const { data: visible } = await supabase.from('rsvps').select('attendee_email,status').eq('event_id', ev.id);
  const victim = visible.find((r) => r.status === 'yes');
  log(`[privacy] anon client can read ${visible.length} attendee emails, e.g. ${victim.attendee_email}`);
  const { error: overwriteErr } = await supabase.from('rsvps').upsert(
    { event_id: ev.id, attendee_name: 'Someone else', attendee_email: victim.attendee_email, status: 'no' },
    { onConflict: 'event_id,attendee_email' }
  );
  const { data: after } = await supabase
    .from('rsvps')
    .select('attendee_name,status')
    .eq('event_id', ev.id)
    .eq('attendee_email', victim.attendee_email)
    .single();
  log(`[impersonation] overwrite error=${overwriteErr?.message ?? 'none'} -> row is now ${JSON.stringify(after)}`);

  // 4. Events in the past are accepted.
  try {
    const past = await createEvent({ starts_at: '2020-01-01T10:00:00Z', capacity: 5 });
    created.push(past.id);
    log(`[past-date] event dated 2020-01-01 accepted (id ${past.id.slice(0, 8)}…)`);
  } catch (e) {
    log(`[past-date] rejected: ${e.message}`);
  }
} finally {
  for (const id of created) await supabase.from('events').delete().eq('id', id);
  log(`[cleanup] deleted ${created.length} probe event(s) and their RSVPs`);
}
