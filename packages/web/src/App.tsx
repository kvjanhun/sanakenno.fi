import { lazy, Suspense, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GameplayView } from './features/gameplay/GameplayView.js';
import { QUICK_GAME_HASH } from './features/quick-game/quick-game-route.js';
import { useSupporterStatus } from './features/supporter/useSupporterStatus.js';
import { ThemeToggle } from './features/theme/ThemeToggle.js';

const AdminLayout = lazy(() => import('@sanakenno/admin'));

const QuickGameView = lazy(() =>
  import('./features/quick-game/QuickGameView.js').then((m) => ({ default: m.QuickGameView })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

type Route = 'admin' | 'quick-game' | 'daily';

function getRoute(): Route {
  const { hash } = window.location;
  if (hash.startsWith('#/admin')) return 'admin';
  return hash === QUICK_GAME_HASH ? 'quick-game' : 'daily';
}

/** Pikakenno at its address for those who have it, otherwise the daily game. */
function Game({ route }: { route: Route }): React.JSX.Element {
  const unlocked = useSupporterStatus();
  if (route !== 'quick-game' || !unlocked) return <GameplayView />;
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Ladataan...</div>}>
      <QuickGameView />
    </Suspense>
  );
}

export function App() {
  const [route, setRoute] = useState(getRoute);

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(getRoute());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {route === 'admin' ? (
        <div className="min-h-dvh flex flex-col">
          <Suspense fallback={<div className="p-8 text-center text-sm">Ladataan ylläpitoa...</div>}>
            <AdminLayout themeToggle={<ThemeToggle />} />
          </Suspense>
        </div>
      ) : (
        <Game route={route} />
      )}
    </QueryClientProvider>
  );
}
