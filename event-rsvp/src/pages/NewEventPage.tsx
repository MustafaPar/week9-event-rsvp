import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import EventForm from '@/components/EventForm';

export default function NewEventPage({ onCreated }: { onCreated: (id: string) => void }) {
  const [generalError, setGeneralError] = useState<string | null>(null);

  async function handleCreate(values: {
    title: string;
    description: string;
    starts_at: string;
    location: string;
    capacity: number;
  }): Promise<string | null> {
    const { data, error } = await supabase.from('events').insert(values).select('id').maybeSingle();
    if (error || !data) {
      return 'We could not create the event. Please try again.';
    }
    onCreated(data.id);
    return null;
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      <a href="/" className="text-sm font-medium text-teal-700 hover:text-teal-800 transition">
        ← Back to events
      </a>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-stone-900">Create event</h1>
      <p className="mt-1 text-stone-600">Fields marked with * are required.</p>
      {generalError && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {generalError}
        </p>
      )}
      <div className="mt-6 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
        <EventForm submitLabel="Create event" onSubmit={handleCreate} />
      </div>
    </div>
  );
}
