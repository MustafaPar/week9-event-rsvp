import type { FormEvent } from 'react';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import EventForm from '@/components/EventForm';

const inputClass =
  'w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-stone-900 placeholder-stone-400 ' +
  'focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 transition';

interface RsvpFormProps {
  eventId: string;
  full: boolean;
  onRsvp: () => void;
}

export default function RsvpForm({ eventId, full, onRsvp }: RsvpFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'yes' | 'no'>('yes');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function validate(): string | null {
    if (!name.trim()) return 'Please enter your name.';
    if (!email.trim()) return 'Please enter your email address.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'That email address does not look valid.';
    }
    return null;
  }

  async function submitRsvp(chosenStatus: 'yes' | 'no') {
    setSuccess(null);
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    if (chosenStatus === 'yes' && full) {
      setError('Event full: no more yes RSVPs can be accepted.');
      return;
    }
    setError(null);
    setSubmitting(true);
    const { error: dbError } = await supabase.rpc('submit_rsvp', {
      p_event_id: eventId,
      p_attendee_name: name.trim(),
      p_attendee_email: email.trim().toLowerCase(),
      p_status: chosenStatus,
    });
    setSubmitting(false);
    if (dbError) {
      const msg = dbError.message ?? '';
      if (msg.includes('already responded')) {
        setError('This email has already responded to this event.');
      } else if (msg.includes('Event full')) {
        setError('Event full: no more yes RSVPs can be accepted.');
      } else if (msg.includes('valid email')) {
        setError('That email address does not look valid.');
      } else if (msg.includes('Name is required')) {
        setError('Please enter your name.');
      } else {
        setError('Something went wrong saving your RSVP. Please try again.');
      }
      return;
    }
    setSuccess(
      chosenStatus === 'yes' ? 'Your RSVP is confirmed. See you there!' : 'Your response was saved.'
    );
    onRsvp();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await submitRsvp(status);
  }

  if (full) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-5">
        <p className="font-semibold text-amber-900">Event full</p>
        <p className="mt-1 text-sm text-amber-800">
          This event has reached its capacity. You can still submit a "No" response below if you had been
          invited.
        </p>
        <div className="mt-4">
          <p className="mb-1.5 text-sm font-medium text-amber-900">Respond "No"</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className={inputClass}
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => void submitRsvp('no')}
              disabled={submitting}
              className="shrink-0 rounded-lg bg-stone-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-60"
            >
              Submit
            </button>
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
          {success && <p className="mt-2 text-sm text-teal-800">{success}</p>}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="rsvpName" className="mb-1.5 block text-sm font-medium text-stone-700">
            Your name <span className="text-red-600">*</span>
          </label>
          <input
            id="rsvpName"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jane Doe"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="rsvpEmail" className="mb-1.5 block text-sm font-medium text-stone-700">
            Email <span className="text-red-600">*</span>
          </label>
          <input
            id="rsvpEmail"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={inputClass}
          />
        </div>
      </div>
      <div>
        <span className="mb-1.5 block text-sm font-medium text-stone-700">
          Will you attend? <span className="text-red-600">*</span>
        </span>
        <div className="flex gap-2">
          {(['yes', 'no'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setStatus(option)}
              className={
                'flex-1 rounded-lg border px-4 py-2.5 text-sm font-semibold transition ' +
                (status === option
                  ? option === 'yes'
                    ? 'border-teal-700 bg-teal-700 text-white shadow-sm'
                    : 'border-stone-700 bg-stone-700 text-white shadow-sm'
                  : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100')
              }
            >
              {option === 'yes' ? 'Yes, count me in' : 'No, I can’t make it'}
            </button>
          ))}
        </div>
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </p>
      )}
      {success && (
        <p className="rounded-lg bg-teal-50 border border-teal-200 px-3.5 py-2.5 text-sm text-teal-800">
          {success}
        </p>
      )}
      <button
        type="submit"
        disabled={submitting}
        className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? 'Sending…' : 'Send RSVP'}
      </button>
    </form>
  );
}
