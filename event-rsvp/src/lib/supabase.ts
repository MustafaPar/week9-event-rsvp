import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase configuration in environment variables.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface EventRow {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  location: string;
  capacity: number;
  created_at: string;
}

export interface RsvpRow {
  id: string;
  event_id: string;
  attendee_name: string;
  attendee_email: string;
  status: 'yes' | 'no';
  created_at: string;
}

export interface EventWithCounts extends EventRow {
  yes_count: number;
  rsvps?: RsvpRow[];
}
