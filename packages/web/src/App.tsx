import { lazy, Suspense, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GameplayView } from './features/gameplay/GameplayView.js';
import { isQuickGamePath, QUICK_GAME_PATH } from './features/quick-game/quick-game-route.js';
import { useQuickGameOpen } from './features/supporter/useSupporterStatus.js';
import { ThemeToggle } from './features/theme/ThemeToggle.js';

const AdminLayout = lazy(() => import('@sanakenno/admin'));

const QuickGameView = lazy(() =>
  import('./features/quick-game/QuickGameView.js').then((m) => ({ default: m.QuickGameView })),
);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

type Route = 'admin' | 'quick-game' | 'daily';

function getRoute(): Route {
  const { hash, pathname, search } = window.location;
  if (hash.startsWith('#/admin')) return 'admin';
  if (!isQuickGamePath(pathname)) return 'daily';
  // The short address leads to the same place, so there is one address to share
  if (pathname !== QUICK_GAME_PATH) {
    window.history.replaceState(null, '', `${QUICK_GAME_PATH}${search}${hash}`);
  }
  return 'quick-game';
}

const loading = <div className="p-8 text-center text-sm">Ladataan...</div>;

/** Pikakenno at its address when it is open, otherwise the daily game. */
function Game({ route }: { route: Route }): React.JSX.Element {
  const open = useQuickGameOpen();
  if (route !== 'quick-game' || open === false) return <GameplayView />;
  if (open === null) return loading;
  return (
    <Suspense fallback={loading}>
      <QuickGameView />
    </Suspense>
  );
}

export function App() {
  const [route, setRoute] = useState(getRoute);

  useEffect(() => {
    const updateRoute = () => setRoute(getRoute());
    window.addEventListener('hashchange', updateRoute);
    window.addEventListener('popstate', updateRoute);
    return () => {
      window.removeEventListener('hashchange', updateRoute);
      window.removeEventListener('popstate', updateRoute);
    };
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
