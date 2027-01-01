import { useState } from 'react';
import { formatClock } from '@sanakenno/shared';
import { EndGameButton, EndGameDialog } from './EndGame.js';
import { useQuickGameStore } from './useQuickGameStore.js';

/** Before the clock starts. The letters are shown only once it runs. */
export function QuickGameStart(): React.JSX.Element {
  const start = useQuickGameStore((s) => s.start);
  const unfinished = useQuickGameStore((s) => s.isUnfinished);
  const [asking, setAsking] = useState(false);
  const seconds = useQuickGameStore((s) => s.remainingSeconds);
  return (
    <div
      className="flex flex-col gap-4 py-10 text-center phone-side:py-4"
      style={{ color: 'var(--color-text-primary)' }}
      data-testid="quick-start"
    >
      <p
        className="text-6xl font-bold leading-none tabular-nums"
        style={{ fontFamily: 'var(--font-game)' }}
      >
        {formatClock(seconds)}
      </p>
      <div>
        <p className="text-lg font-semibold">
          {unfinished ? 'Pelisi jäi kesken.' : 'Viisi kirjainta, minuutti aikaa!'}
        </p>
        <p className="m-0 mx-auto mt-1 max-w-[300px] text-sm">
          {unfinished
            ? 'Peli jatkuu siitä, mihin jäit.'
            : 'Jokainen sana antaa lisäaikaa. Sinulla on kolme yritystä, ja paras niistä jää voimaan.'}
        </p>
      </div>
      <div className="flex flex-col items-center gap-4 phone-side:flex-row phone-side:justify-center">
        <button
          type="button"
          onClick={start}
          className="h-12 cursor-pointer rounded-xl border-none px-10 text-base font-semibold"
          style={{ backgroundColor: 'var(--color-action)', color: 'var(--color-on-action)' }}
        >
          {unfinished ? 'Jatka' : 'Aloita'}
        </button>
        {unfinished && <EndGameButton onClick={() => setAsking(true)} />}
      </div>
      <EndGameDialog open={asking && unfinished} onClose={() => setAsking(false)} />
    </div>
  );
}
