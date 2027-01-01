/**
 * Tracks the in-session discovery order of regular and bonus words so merged
 * `FoundWords` pill rows show the newest finds first across both types.
 */
let seq = 0;
const wordRanks = new Map<string, number>();

export function recordRecentWord(word: string): void {
  seq += 1;
  wordRanks.set(word, seq);
}

export function getRecentWordRank(word: string): number {
  return wordRanks.get(word) ?? 0;
}

export function resetRecentWordOrder(): void {
  seq = 0;
  wordRanks.clear();
}
