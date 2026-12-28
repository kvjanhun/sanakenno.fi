import { rankColor } from './rank-colors.js';
import { useRankColors } from './useDisplaySettingsStore.js';

export interface RankDotProps {
  rank: string;
  testId?: string;
  className?: string;
}

/** Dot in the color of a rank, beside the rank's name. Shown only when the bar has rank colors. */
export function RankDot({ rank, testId, className = '' }: RankDotProps): React.JSX.Element | null {
  if (!useRankColors()) return null;
  return (
    <span
      aria-hidden="true"
      data-testid={testId}
      className={`h-2.5 w-2.5 shrink-0 rounded-full ${className}`}
      style={{ backgroundColor: rankColor(rank) }}
    />
  );
}
