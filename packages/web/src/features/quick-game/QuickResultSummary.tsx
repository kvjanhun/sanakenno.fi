import {
  countQuickPangrams,
  formatClock,
  QUICK_GAME_MAX_TRIES,
  quickRankForScore,
  type DailyQuickGame,
  type QuickDay,
} from '@sanakenno/shared';
import { Stat, useStatsPanel } from '../modals/StatsParts.js';
import { RankDot } from '../theme/RankDot.js';
import { rankColor } from '../theme/rank-colors.js';

const CARD_STYLE = {
  background: 'var(--color-bg-secondary)',
  border: 'var(--border-width) solid var(--color-outline)',
};

/** The rank and the numbers of the run that just ended. */
export function RunSummary({
  game,
  found,
  score,
  elapsedMs,
}: {
  game: DailyQuickGame;
  found: string[];
  score: number;
  elapsedMs: number;
}): React.JSX.Element {
  const panel = useStatsPanel();
  const rank = quickRankForScore(score, game.max_score);
  const percent = game.max_score > 0 ? Math.min(100, (score / game.max_score) * 100) : 0;
  return (
    <div className="flex flex-col gap-3 rounded-xl p-3" style={CARD_STYLE}>
      <div>
        <div className="mb-1.5 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 font-bold">
            <RankDot rank={rank} />
            {rank}
          </span>
          <span className="font-bold tabular-nums">{percent.toFixed(0)} %</span>
        </div>
        <div
          className="h-[15px] overflow-hidden rounded-full border border-solid"
          style={{
            backgroundColor: 'var(--color-track)',
            borderColor: 'var(--color-outline)',
            boxShadow: 'var(--shadow-track)',
          }}
          aria-hidden="true"
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${percent}%`,
              backgroundColor: rankColor(rank),
              backgroundImage: 'var(--shading-bar)',
              boxShadow: 'var(--shadow-bar)',
            }}
          />
        </div>
      </div>
      <div className={`grid grid-cols-[1fr_1.3fr_1fr] ${panel.className}`} style={panel.style}>
        <Stat
          icon="alphabetical-sorting-az"
          label="Sanoja"
          value={`${found.length}/${game.words.length}`}
          divider
        />
        <Stat icon="flash-on" label="Pangrammeja" value={countQuickPangrams(found)} divider />
        <Stat icon="clock" label="Peliaika" value={formatClock(Math.round(elapsedMs / 1000))} />
      </div>
    </div>
  );
}

/** A cell of the comb, filled when its try has been used. */
function TryCell({ used }: { used: boolean }): React.JSX.Element {
  return (
    <svg width={24} height={27} viewBox="0 0 24 27" aria-hidden="true">
      <polygon
        points="12,1.5 22.4,7.5 22.4,19.5 12,25.5 1.6,19.5 1.6,7.5"
        strokeWidth={1.5}
        strokeLinejoin="round"
        style={{
          fill: used ? 'var(--color-center)' : 'transparent',
          stroke: used ? 'var(--color-center)' : 'var(--color-text-tertiary)',
        }}
      />
    </svg>
  );
}

/** How many of the day's tries are used, and the best of them. */
export function DaySummary({ day }: { day: QuickDay }): React.JSX.Element {
  const tries = Math.min(day.tries, QUICK_GAME_MAX_TRIES);
  return (
    <div
      className="flex items-center justify-between rounded-xl p-3"
      style={CARD_STYLE}
      data-testid="quick-day-figures"
    >
      <div className="flex items-center gap-3">
        <span className="flex gap-1">
          {Array.from({ length: QUICK_GAME_MAX_TRIES }, (_, i) => (
            <TryCell key={i} used={i < tries} />
          ))}
        </span>
        <p className="m-0 leading-tight">
          <span className="block text-xl font-bold leading-tight tabular-nums">
            {tries}/{QUICK_GAME_MAX_TRIES}
          </span>
          <span className="block text-xs">yritystä</span>
        </p>
      </div>
      <p className="m-0 text-right leading-tight">
        <span className="block text-xl font-bold leading-tight tabular-nums">{day.score} p.</span>
        <span className="block text-xs">päivän paras</span>
      </p>
    </div>
  );
}
