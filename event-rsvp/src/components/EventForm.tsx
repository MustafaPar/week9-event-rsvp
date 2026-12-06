import type { FormEvent } from 'react';
import { useState } from 'react';

interface EventFormProps {
  initial?: {
    title: string;
    description: string;
    starts_at: string;
    location: string;
    capacity: number;
  };
  submitLabel: string;
  onSubmit: (values: {
    title: string;
    description: string;
    starts_at: string;
    location: string;
    capacity: number;
  }) => Promise<string | null>;
  onCancel?: () => void;
}

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function EventForm({ initial, submitLabel, onSubmit, onCancel }: EventFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [startsAt, setStartsAt] = useState(
    initial?.starts_at
      ? toLocalInputValue(new Date(initial.starts_at))
      : toLocalInputValue(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))
  );
  const [location, setLocation] = useState(initial?.location ?? '');
  const [capacity, setCapacity] = useState(String(initial?.capacity ?? 50));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function validate(): string | null {
    if (!title.trim()) return 'Please enter a title for the event.';
    if (!startsAt) return 'Please pick a date and time.';
    const parsed = new Date(startsAt);
    if (isNaN(parsed.getTime())) return 'That date and time does not look valid.';
    // New events, and edits that change the date, must be in the future.
    // Compared as form values, because the input has minute precision.
    const dateChanged = !initial || startsAt !== toLocalInputValue(new Date(initial.starts_at));
    if (dateChanged && parsed.getTime() <= Date.now()) {
      return 'The event date and time must be in the future.';
    }
    if (!location.trim()) return 'Please enter a location.';
    const capNum = Number(capacity);
    if (!capacity.trim() || isNaN(capNum) || !Number.isInteger(capNum) || capNum < 1) {
      return 'Capacity must be a whole number of at least 1.';
    }
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setSaving(true);
    const err = await onSubmit({
      title: title.trim(),
      description: description.trim(),
      starts_at: new Date(startsAt).toISOString(),
      location: location.trim(),
      capacity: Number(capacity),
    });
    setSaving(false);
    if (err) setError(err);
  }

  const inputClass =
    'w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-stone-900 placeholder-stone-400 ' +
    'focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 transition';

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label htmlFor="title" className="mb-1.5 block text-sm font-medium text-stone-700">
          Title <span className="text-red-600">*</span>
        </label>
        <input
          id="title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Spring Meetup"
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="description" className="mb-1.5 block text-sm font-medium text-stone-700">
          Description
        </label>
        <textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What is this event about?"
          rows={3}
          className={inputClass}
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="startsAt" className="mb-1.5 block text-sm font-medium text-stone-700">
            Date &amp; time <span className="text-red-600">*</span>
          </label>
          <input
            id="startsAt"
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="capacity" className="mb-1.5 block text-sm font-medium text-stone-700">
            Capacity <span className="text-red-600">*</span>
          </label>
          <input
            id="capacity"
            type="number"
            min={1}
            step={1}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>
      <div>
        <label htmlFor="location" className="mb-1.5 block text-sm font-medium text-stone-700">
          Location <span className="text-red-600">*</span>
        </label>
        <input
          id="location"
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Community Hall, Main St."
          className={inputClass}
        />
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-stone-300 px-5 py-2.5 text-sm font-medium text-stone-700 transition hover:bg-stone-100"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
