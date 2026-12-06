import { useCallback, useEffect, useState } from 'react';
import { supabase, type EventRow, type RsvpRow } from '@/lib/supabase';
import RsvpForm from '@/components/RsvpForm';

interface EventDetailProps {
  eventId: string;
  onNavigateHome: () => void;
}

export default function EventDetail({ eventId, onNavigateHome }: EventDetailProps) {
  const [event, setEvent] = useState<EventRow | null>(null);
  const [rsvps, setRsvps] = useState<RsvpRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const [eventRes, rsvpRes] = await Promise.all([
      supabase.from('events').select('*').eq('id', eventId).maybeSingle(),
      // Only the columns visitors may read; attendee_email is not granted to the anon role.
      supabase
        .from('rsvps')
        .select('id, event_id, attendee_name, status, created_at')
        .eq('event_id', eventId)
        .order('created_at', { ascending: false }),
    ]);
    if (eventRes.error || rsvpRes.error) {
      setError('We could not load this event. Please refresh the page to try again.');
      setLoading(false);
      return;
    }
    if (!eventRes.data) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setEvent(eventRes.data);
    setRsvps(rsvpRes.data ?? []);
    setLoading(false);
  }, [eventId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleDelete() {
    const confirmed = window.confirm('Delete this event and all of its RSVPs? This cannot be undone.');
    if (!confirmed || !event) return;
    const { error: dbError } = await supabase.from('events').delete().eq('id', event.id);
    if (dbError) {
      setError('We could not delete the event. Please try again.');
      return;
    }
    onNavigateHome();
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <div className="h-64 animate-pulse rounded-xl bg-stone-200/70" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-stone-900">Event not found</h1>
        <p className="mt-2 text-stone-600">This event may have been deleted.</p>
        <a href="#/" className="mt-6 inline-block rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800">
          Back to events
        </a>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
        <p role="alert" className="text-stone-700">
          {error ?? 'We could not load this event. Please refresh the page to try again.'}
        </p>
        <a href="#/" className="mt-6 inline-block rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800">
          Back to events
        </a>
      </div>
    );
  }

  const yesCount = rsvps.filter((r) => r.status === 'yes').length;
  const noCount = rsvps.length - yesCount;
  const isFull = yesCount >= event.capacity;
  const hasStarted = new Date(event.starts_at).getTime() <= Date.now();
  const pct = Math.min(100, Math.round((yesCount / event.capacity) * 100));

  const formattedDate = new Date(event.starts_at).toLocaleString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <a href="#/" className="text-sm font-medium text-teal-700 hover:text-teal-800 transition">
        ← Back to events
      </a>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-stone-900">{event.title}</h1>
            <p className="mt-2 text-stone-700">{formattedDate}</p>
            <p className="text-stone-600">{event.location}</p>
          </div>
          {isFull && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800">
              Event full
            </span>
          )}
        </div>

        {event.description && (
          <p className="mt-4 whitespace-pre-line text-stone-700 leading-relaxed">{event.description}</p>
        )}

        <div className="mt-6">
          <div className="flex items-center justify-between text-sm font-medium text-stone-700">
            <span>
              {yesCount} of {event.capacity} attending
              {noCount > 0 && <span className="text-stone-500"> · {noCount} declined</span>}
            </span>
            <span>{pct}%</span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
            <div
              className={`h-full rounded-full transition-all ${isFull ? 'bg-amber-500' : 'bg-teal-600'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="mt-6 flex gap-3 border-t border-stone-200 pt-5">
          <a
            href={`#/events/${event.id}/edit`}
            className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 transition hover:bg-stone-100"
          >
            Edit event
          </a>
          <button
            type="button"
            onClick={() => void handleDelete()}
            className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50"
          >
            Delete event
          </button>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold text-stone-900">RSVP to this event</h2>
        <p className="mt-1 mb-5 text-sm text-stone-600">
          {hasStarted
            ? 'This event has already started, so RSVPs are closed.'
            : isFull
              ? 'This event has reached its capacity.'
              : `Let the organizer know if you are coming. ${event.capacity - yesCount} spot${event.capacity - yesCount === 1 ? '' : 's'} left.`}
        </p>
        {!hasStarted && <RsvpForm eventId={event.id} full={isFull} onRsvp={() => void load()} />}
      </div>

      {rsvps.length > 0 && (
        <div className="mt-6 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold text-stone-900">
            Who's coming{' '}
            <span className="text-sm font-normal text-stone-500">({rsvps.length} response{rsvps.length === 1 ? '' : 's'})</span>
          </h2>
          <ul className="mt-4 divide-y divide-stone-100">
            {rsvps.map((rsvp) => (
              <li key={rsvp.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium text-stone-900">{rsvp.attendee_name}</p>
                </div>
                <span
                  className={
                    'rounded-full px-2.5 py-0.5 text-xs font-semibold ' +
                    (rsvp.status === 'yes'
                      ? 'bg-teal-100 text-teal-800'
                      : 'bg-stone-100 text-stone-600')
                  }
                >
                  {rsvp.status === 'yes' ? 'Going' : 'Not going'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
