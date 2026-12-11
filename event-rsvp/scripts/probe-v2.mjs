// Re-checks the issues after Bolt's version 2, which routes RSVPs through submit_rsvp()
// and hides attendee emails. Uses the same public (anon) client as the browser app.
// Run from event-rsvp/:  node --env-file=.env scripts/probe-v2.mjs
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
const tag = `probe-${Date.now()}`;
const log = (...a) => console.log(...a);
const created = [];

async function createEvent(fields) {
  const { data, error } = await supabase
    .from('events')
    .insert({ title: tag, location: 'Probe Hall', description: '', ...fields })
    .select()
    .single();
  if (error) throw error;
  created.push(data.id);
  return data;
}

const rsvp = (eventId, i, status = 'yes', name = `Guest ${i}`) =>
  supabase.rpc('submit_rsvp', {
    p_event_id: eventId,
    p_attendee_name: name,
    p_attendee_email: `guest${i}@example.com`,
    p_status: status,
  });

async function yesCount(eventId) {
  const { data } = await supabase.from('rsvps').select('status').eq('event_id', eventId);
  return data.filter((r) => r.status === 'yes').length;
}

try {
  // 1. Concurrency: 10 simultaneous yes RSVPs, capacity 2, repeated 10 times.
  const tally = [];
  for (let run = 0; run < 10; run++) {
    const ev = await createEvent({ starts_at: '2027-03-01T18:00:00Z', capacity: 2 });
    await Promise.all(Array.from({ length: 10 }, (_, i) => rsvp(ev.id, i)));
    tally.push(await yesCount(ev.id));
  }
  log(`[race] capacity=2, 10 concurrent yes RSVPs x10 runs -> yes rows per run: ${tally.join(', ')}`);

  const ev = await createEvent({ starts_at: '2027-03-01T18:00:00Z', capacity: 5 });
  await rsvp(ev.id, 1);
  await rsvp(ev.id, 2);
  await rsvp(ev.id, 3);

  // 2. Capacity floor: below the yes count must fail; a valid decrease must succeed.
  const low = await supabase.from('events').update({ capacity: 1 }).eq('id', ev.id);
  log(`[capacity-edit] yes=3, set capacity=1 -> error=${low.error?.message ?? 'none (accepted)'}`);
  const ok = await supabase.from('events').update({ capacity: 4 }).eq('id', ev.id);
  log(`[capacity-edit] yes=3, set capacity=4 (valid) -> error=${ok.error?.message ?? 'none (accepted)'}`);
  const up = await supabase.from('events').update({ capacity: 6 }).eq('id', ev.id);
  log(`[capacity-edit] set capacity=6 (increase) -> error=${up.error?.message ?? 'none (accepted)'}`);

  // 3. Privacy and integrity.
  const emails = await supabase.from('rsvps').select('attendee_email').eq('event_id', ev.id);
  log(`[privacy] select attendee_email -> ${emails.error ? 'error: ' + emails.error.message : JSON.stringify(emails.data)}`);
  const over = await rsvp(ev.id, 1, 'no', 'Someone else');
  log(`[impersonation] submit_rsvp with an existing email -> ${over.error?.message ?? 'accepted'}`);
  const direct = await supabase
    .from('rsvps')
    .update({ status: 'no' })
    .eq('event_id', ev.id)
    .select();
  log(`[impersonation] direct UPDATE on rsvps -> ${direct.error ? 'error: ' + direct.error.message : 'rows changed: ' + direct.data.length}`);

  // 4. Past dates (not part of the Bolt prompt; fixed outside Bolt, in the UI).
  const past = await createEvent({ starts_at: '2020-01-01T10:00:00Z', capacity: 5 });
  log(`[past-date] event dated 2020-01-01 accepted by the API (id ${past.id.slice(0, 8)}…)`);
} finally {
  for (const id of created) await supabase.from('events').delete().eq('id', id);
  log(`[cleanup] deleted ${created.length} probe event(s) and their RSVPs`);
}
