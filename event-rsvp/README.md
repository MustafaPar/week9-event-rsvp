# Event RSVP

A small event RSVP app: create events, share them, and collect yes/no responses with a capacity limit.

## Features

- Create, view, edit, and delete events (title, description, date/time, location, capacity)
- Visitors RSVP "yes" or "no" with their name and email on the event page
- Capacity is enforced: once an event is full, new "yes" RSVPs are blocked and the page shows "Event full"
- Live count of "yes" RSVPs vs. capacity on every event card and detail page
- Validation for required fields and email format, with friendly error messages
- RSVP list per event; the same email updating an RSVP replaces its previous answer

## Running locally

1. Install dependencies:

   ```
   npm install
   ```

2. Start the dev server:

   ```
   npm run dev
   ```

3. Open the URL shown in the terminal (usually http://localhost:5173).

Data is stored in a hosted Supabase database, so events and RSVPs persist across reloads and are shared by anyone who opens the app. The connection details live in the `.env` file (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`).

## Build

```
npm run build
```

outputs a production bundle in `dist/`.

## Notes

- Capacity is enforced at the database level with a trigger, so it holds even if several people submit at the same moment.
- This app has no sign-in; all visitors share the same event list and can create or edit events.
