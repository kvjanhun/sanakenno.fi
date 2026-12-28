import { RANKS } from '@sanakenno/shared';

const rankLimit = (rankName: string) => RANKS.find((r) => r.name === rankName)?.pct ?? 0;

/** The color of a rank, for bars and dots only: several of them are too light for text. */
export function rankColor(rankName: string): string {
  return `var(--color-rank-${rankLimit(rankName)})`;
}

/** Tell the stylesheet which rank is on screen, so that "Tason mukaan" takes its color. */
export function applyRankToRoot(rankName: string): void {
  document.documentElement.setAttribute('data-rank', String(rankLimit(rankName)));
}
