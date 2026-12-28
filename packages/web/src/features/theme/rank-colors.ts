import { RANKS } from '@sanakenno/shared';

/** The color of a rank, for bars and dots only: several of them are too light for text. */
export function rankColor(rankName: string): string {
  const pct = RANKS.find((r) => r.name === rankName)?.pct ?? 0;
  return `var(--color-rank-${pct})`;
}
