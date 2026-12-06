import { useEffect, useState } from 'react';
import { supabase, type EventRow } from '@/lib/supabase';
import EventForm from '@/components/EventForm';

interface EditEventPageProps {
  eventId: string;
  onSaved: (id: string) => void;
}

export default function EditEventPage({ eventId, onSaved }: EditEventPageProps) {
  const [event, setEvent] = useState<EventRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.from('events').select('*').eq('id', eventId).maybeSingle();
      if (cancelled) return;
      if (error) {
        setLoadError(true);
      } else if (!data) {
        setNotFound(true);
      } else {
        setEvent(data);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  async function handleSave(values: {
    title: string;
    description: string;
    starts_at: string;
    location: string;
    capacity: number;
  }): Promise<string | null> {
    const { error } = await supabase.from('events').update(values).eq('id', eventId);
    if (error) {
      const msg = error.message ?? '';
      const match = msg.match(/(\d+) people are already attending[^.]*\./);
      if (match) return match[0];
      return 'We could not save your changes. Please try again.';
    }
    onSaved(eventId);
    return null;
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
        <div className="h-64 animate-pulse rounded-xl bg-stone-200/70" />
      </div>
    );
  }

  if (notFound || loadError || !event) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-stone-900">
          {loadError ? 'Something went wrong' : 'Event not found'}
        </h1>
        <p className="mt-2 text-stone-600">
          {loadError ? 'We could not load this event. Please try again.' : 'This event may have been deleted.'}
        </p>
        <a href="#/" className="mt-6 inline-block rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800">
          Back to events
        </a>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      <a href={`#/events/${event.id}`} className="text-sm font-medium text-teal-700 hover:text-teal-800 transition">
        ← Back to event
      </a>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-stone-900">Edit event</h1>
      <div className="mt-6 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
        <EventForm
          submitLabel="Save changes"
          initial={{
            title: event.title,
            description: event.description,
            starts_at: event.starts_at,
            location: event.location,
            capacity: event.capacity,
          }}
          onSubmit={handleSave}
          onCancel={() => onSaved(event.id)}
        />
      </div>
    </div>
  );
}
