import { formatClock, QUICK_GAME_START_MS, quickRankForScore } from '@sanakenno/shared';
import { ZapIcon } from '../gameplay/icons.js';
import { useQuickGameStore } from './useQuickGameStore.js';

const FULL_SECONDS = QUICK_GAME_START_MS / 1000;

/** The time left, with a bar that empties during the last minute, and the points. */
export function QuickGameClock(): React.JSX.Element | null {
  const game = useQuickGameStore((s) => s.game);
  const score = useQuickGameStore((s) => s.score);
  const seconds = useQuickGameStore((s) => s.remainingSeconds);
  if (!game) return null;
  const share = Math.min(1, seconds / FULL_SECONDS);
  return (
    <div className="w-full">
      <div className="mb-1.5 flex items-center justify-between">
        <span
          role="timer"
          aria-label="Aikaa jäljellä"
          className="text-[26px] font-bold leading-none tabular-nums"
          style={{ color: 'var(--color-text-primary)', fontFamily: 'var(--font-game)' }}
        >
          {formatClock(seconds)}
        </span>
        <span
          className="flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold tabular-nums"
          style={{
            backgroundColor: 'var(--color-rank-button)',
            color: 'var(--color-on-rank-button)',
            boxShadow: 'inset 0 0 0 var(--border-width) var(--color-rank-button-border)',
          }}
        >
          <span data-testid="quick-score">{score} p.</span>
          <span aria-hidden="true">·</span>
          <span data-testid="quick-rank">{quickRankForScore(score, game.max_score)}</span>
        </span>
      </div>
      <div className="flex h-5 items-center gap-2.5">
        <div
          className="h-[15px] flex-1 overflow-hidden rounded-full border border-solid"
          style={{
            backgroundColor: 'var(--color-rank-track)',
            borderColor: 'var(--color-outline)',
            boxShadow: 'var(--shadow-rank-track)',
          }}
          aria-hidden="true"
        >
          <div
            className="h-full rounded-full transition-[width] duration-1000 ease-linear motion-reduce:transition-none"
            data-testid="quick-time-bar"
            style={{
              width: `${share * 100}%`,
              backgroundColor: 'var(--color-progress)',
              backgroundImage: 'var(--shading-bar)',
              boxShadow: 'var(--shadow-bar)',
            }}
          />
        </div>
        <ZapIcon size={18} style={{ color: 'var(--color-icon)' }} />
      </div>
    </div>
  );
}
