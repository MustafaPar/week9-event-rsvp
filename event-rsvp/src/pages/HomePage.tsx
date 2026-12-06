import { useEffect, useMemo, useState } from 'react';
import { supabase, type EventWithCounts } from '@/lib/supabase';

export default function HomePage() {
  const [events, setEvents] = useState<EventWithCounts[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  async function load() {
    const { data, error: dbError } = await supabase
      .from('events')
      .select('*, rsvps(status)')
      .order('starts_at', { ascending: true });
    if (dbError) {
      setError('We could not load events. Please refresh the page to try again.');
      setEvents([]);
      return;
    }
    const mapped: EventWithCounts[] = (data ?? []).map((row) => {
      const statuses = (row.rsvps ?? []) as { status: string }[];
      return {
        ...row,
        rsvps: undefined,
        yes_count: statuses.filter((r) => r.status === 'yes').length,
      };
    });
    setEvents(mapped);
  }

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    if (!events) return null;
    const q = query.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.location.toLowerCase().includes(q)
    );
  }, [events, query]);

  function formatDateTime(iso: string) {
    return new Date(iso).toLocaleString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-stone-900">Upcoming events</h1>
          <p className="mt-1 text-stone-600">
            Browse events and let organizers know if you can make it.
          </p>
        </div>
        <a
          href="#/new"
          className="inline-flex items-center justify-center rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
        >
          Create event
        </a>
      </div>

      {events && events.length > 0 && (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by title or location…"
          className="mt-6 w-full max-w-md rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-stone-900 placeholder-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 transition"
        />
      )}

      {error && (
        <p role="alert" className="mt-6 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {!events && !error && (
        <div className="mt-8 grid gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-stone-200/70" />
          ))}
        </div>
      )}

      {filtered && filtered.length === 0 && (
        <div className="mt-10 rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="text-lg font-medium text-stone-900">
            {query ? 'No events match your search.' : 'No events yet'}
          </p>
          <p className="mt-1 text-sm text-stone-600">
            {query ? 'Try a different search term.' : 'Create your first event to start collecting RSVPs.'}
          </p>
          {!query && (
            <a
              href="#/new"
              className="mt-4 inline-block rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              Create event
            </a>
          )}
        </div>
      )}

      {filtered && filtered.length > 0 && (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {filtered.map((event) => {
            const isFull = event.yes_count >= event.capacity;
            const pct = Math.min(100, Math.round((event.yes_count / event.capacity) * 100));
            const past = new Date(event.starts_at).getTime() < Date.now();
            return (
              <li key={event.id}>
                <a
                  href={`#/events/${event.id}`}
                  className="block h-full rounded-xl border border-stone-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-semibold text-stone-900">{event.title}</h2>
                    {isFull && (
                      <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        Event full
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-stone-600">
                    {formatDateTime(event.starts_at)}
                    {past && ' · past'}
                  </p>
                  <p className="mt-0.5 text-sm text-stone-600">{event.location}</p>
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs font-medium text-stone-600">
                      <span>
                        {event.yes_count} of {event.capacity} going
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                      <div
                        className={`h-full rounded-full transition-all ${isFull ? 'bg-amber-500' : 'bg-teal-600'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
