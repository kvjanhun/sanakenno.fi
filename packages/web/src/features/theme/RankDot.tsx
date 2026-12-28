import { rankColor } from './rank-colors.js';
import { useMultiColor } from './usePaletteStore.js';

export interface RankDotProps {
  rank: string;
  testId?: string;
  className?: string;
}

/** Dot in the color of a rank, beside the rank's name. Only the multi-color palette shows it. */
export function RankDot({ rank, testId, className = '' }: RankDotProps): React.JSX.Element | null {
  if (!useMultiColor()) return null;
  return (
    <span
      aria-hidden="true"
      data-testid={testId}
      className={`h-2.5 w-2.5 shrink-0 rounded-full ${className}`}
      style={{ backgroundColor: rankColor(rank) }}
    />
  );
}
