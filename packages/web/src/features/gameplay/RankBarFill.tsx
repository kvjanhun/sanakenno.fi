import { useState } from 'react';
import { RANKS } from '@sanakenno/shared';
import { rankColor } from '../theme/rank-colors.js';
import { useGameStore } from './useGameStore.js';

const SHADING =
  'linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.05) 45%, rgba(0, 0, 0, 0.08) 100%)';

const rankPct = (name: string) => RANKS.find((r) => r.name === name)?.pct ?? 0;

/** The rank the player just rose from, or null when the rank changed because a board was loaded. */
function useRankRisenFrom(rank: string): string | null {
  const puzzleNumber = useGameStore((s) => s.puzzle?.puzzle_number);
  const timerEpoch = useGameStore((s) => s.timerEpoch);
  const board = `${puzzleNumber}:${timerEpoch}`;

  const [seen, setSeen] = useState({ rank, board, risenFrom: null as string | null });
  if (seen.rank !== rank || seen.board !== board) {
    const hasRisen = seen.board === board && rankPct(rank) > rankPct(seen.rank);
    setSeen({ rank, board, risenFrom: hasRisen ? seen.rank : null });
  }
  return seen.risenFrom;
}

/** The filled part of the rank bar. On a new rank the old color fades out on top of the new one. */
export function RankBarFill({
  rank,
  progress,
}: {
  rank: string;
  progress: number;
}): React.JSX.Element {
  const risenFrom = useRankRisenFrom(rank);

  return (
    <div
      className="relative h-full rounded-full overflow-hidden transition-[width] duration-200 ease-out"
      data-testid="rank-progress-fill"
      style={{
        width: `${progress}%`,
        backgroundColor: rankColor(rank),
        backgroundImage: SHADING,
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.15)',
      }}
    >
      {risenFrom && (
        <div
          key={rank}
          className="absolute inset-0 rank-color-fade"
          data-testid="rank-color-fade"
          style={{ backgroundColor: rankColor(risenFrom), backgroundImage: SHADING }}
        />
      )}
    </div>
  );
}
