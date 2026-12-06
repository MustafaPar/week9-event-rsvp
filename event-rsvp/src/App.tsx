import { useEffect, useState } from 'react';
import HomePage from '@/pages/HomePage';
import EventDetailPage from '@/pages/EventDetailPage';
import NewEventPage from '@/pages/NewEventPage';
import EditEventPage from '@/pages/EditEventPage';

type Route =
  | { name: 'home' }
  | { name: 'new' }
  | { name: 'detail'; id: string }
  | { name: 'edit'; id: string };

function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '') || '/';
  const newMatch = path.match(/^\/new\/?$/);
  if (newMatch) return { name: 'new' };
  const editMatch = path.match(/^\/events\/([^/]+)\/edit\/?$/);
  if (editMatch) return { name: 'edit', id: editMatch[1] };
  const detailMatch = path.match(/^\/events\/([^/]+)\/?$/);
  if (detailMatch) return { name: 'detail', id: detailMatch[1] };
  return { name: 'home' };
}

function navigate(path: string) {
  window.location.hash = path;
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseRoute(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900">
      <header className="border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <a
            href="#/"
            className="flex items-center gap-2 text-lg font-bold tracking-tight text-stone-900"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-sm font-bold text-white">
              R
            </span>
            RSVP
          </a>
          <a
            href="#/new"
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
          >
            Create event
          </a>
        </div>
      </header>

      <main>
        {route.name === 'home' && <HomePage />}
        {route.name === 'new' && (
          <NewEventPage onCreated={(id) => navigate(`/events/${id}`)} />
        )}
        {route.name === 'detail' && (
          <EventDetailPage
            key={route.id}
            eventId={route.id}
            onNavigateHome={() => navigate('/')}
          />
        )}
        {route.name === 'edit' && (
          <EditEventPage key={route.id} eventId={route.id} onSaved={(id) => navigate(`/events/${id}`)} />
        )}
      </main>

      <footer className="border-t border-stone-200 py-6 text-center text-sm text-stone-500">
        Event RSVP · built with Bolt
      </footer>
    </div>
  );
}
