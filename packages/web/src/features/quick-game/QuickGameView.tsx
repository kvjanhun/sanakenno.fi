import { useLayoutEffect, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { fetchQuickGame } from '../../api/client.js';
import { ArrowLeftIcon } from '../gameplay/icons.js';
import { QuickGameBoard } from './QuickGameBoard.js';
import { QuickGameResult } from './QuickGameResult.js';
import { useQuickGameStore } from './useQuickGameStore.js';

/** Pikakenno: five letters against a clock that every found word extends. */
export function QuickGameView(): React.JSX.Element {
  const phase = useQuickGameStore((s) => s.phase);
  const best = useQuickGameStore((s) => s.best);
  const mountedRef = useRef(false);
  const { mutate, isPending, isError } = useMutation({
    mutationFn: fetchQuickGame,
    networkMode: 'always',
    retry: false,
    // An answer that comes after leaving the view starts nothing
    onSuccess: (game) => {
      if (mountedRef.current) useQuickGameStore.getState().start(game);
    },
  });

  // In a layout effect, so that it always runs before the first press of the button
  useLayoutEffect(() => {
    mountedRef.current = true;
    useQuickGameStore.getState().reset();
    return () => {
      mountedRef.current = false;
      useQuickGameStore.getState().reset();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 overflow-y-auto"
      style={{ backgroundColor: 'var(--color-bg-primary)', color: 'var(--color-text-primary)' }}
    >
      <header
        className="sticky top-0 z-10 border-b"
        style={{
          backgroundColor: 'var(--color-bg-primary)',
          borderColor: 'var(--color-border)',
          paddingTop: 'env(safe-area-inset-top)',
        }}
      >
        <div className="relative mx-auto flex h-12 w-full max-w-[440px] items-center justify-center">
          <a
            href="#/"
            aria-label="Takaisin päivän kennoon"
            className="absolute left-1 flex h-10 w-10 items-center justify-center rounded-lg"
            style={{ color: 'var(--color-link)' }}
          >
            <ArrowLeftIcon />
          </a>
          <h1 className="m-0 text-lg font-semibold">Pikakenno</h1>
        </div>
      </header>

      <main
        className="mx-auto w-full max-w-[440px] px-3.5 sm:px-4"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)' }}
      >
        {phase === 'playing' && <QuickGameBoard />}
        {phase === 'over' && <QuickGameResult />}
        {phase === 'start' && (
          <div className="space-y-3 py-8 text-center">
            <p className="m-0 text-lg font-semibold">Viisi kirjainta ja minuutti aikaa.</p>
            <p className="m-0 text-sm">
              Jokainen löydetty sana antaa 5 sekuntia lisää, ja kaikki kirjaimet käyttävä sana 15
              sekuntia. Sanassa on vähintään neljä kirjainta, ja keskimmäinen on aina mukana.
            </p>
            {best > 0 && <p className="m-0 text-sm font-bold">Ennätyksesi on {best} p</p>}
          </div>
        )}
        {phase !== 'playing' && (
          <div className="text-center">
            {isError && (
              <p role="alert" className="mb-3 text-sm" style={{ color: 'var(--color-error)' }}>
                Pelin haku epäonnistui. Tarkista verkkoyhteys ja yritä uudelleen.
              </p>
            )}
            <button
              type="button"
              disabled={isPending}
              onClick={() => mutate()}
              className="h-11 cursor-pointer rounded-xl border-none px-8 font-semibold disabled:opacity-60"
              style={{ backgroundColor: 'var(--color-action)', color: 'var(--color-on-action)' }}
            >
              {phase === 'over' ? 'Pelaa uudestaan' : 'Aloita'}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
