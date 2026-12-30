import { isWordFormableByPuzzle } from '../puzzle/puzzle-freeze.queries.js';

export interface BonusWordsPuzzle {
  /** The puzzle's own words, which are never also its bonus words. */
  words: readonly string[];
  all_letters: string;
  center: string;
}

/** Pick the words that supporters can find in a puzzle besides its own. */
export function pickBonusWords(
  puzzle: BonusWordsPuzzle,
  bonusWords: readonly string[],
  blockedWords: readonly string[],
): string[] {
  const taken = new Set([...puzzle.words, ...blockedWords]);
  return bonusWords.filter(
    (word) => !taken.has(word) && isWordFormableByPuzzle(word, puzzle.all_letters, puzzle.center),
  );
}
