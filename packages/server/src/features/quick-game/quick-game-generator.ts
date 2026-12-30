import {
  isPangram,
  QUICK_GAME_LETTERS,
  QUICK_GAME_MAX_SHARED_LETTERS,
  QUICK_GAME_MAX_WORDS,
  QUICK_GAME_MIN_WORDS,
} from '@sanakenno/shared';
import { getWordlist, puzzleWords } from '../puzzle/wordlist.js';

/** How many letter sets are tried before the rules are loosened, and again after that. */
const MAX_TRIES = 600;

export interface QuickGameLetters {
  /** Five letters in order, separated by commas as in the main game. */
  letters: string;
  center: string;
}

export interface QuickGameRules {
  blockedWords: string[];
  extraWords: string[];
  /** Letters of the same day's Sanakenno. */
  mainLetters: readonly string[];
  /** Letter sets that other days already have. */
  usedLetters: ReadonlySet<string>;
  /** Letter sets that the admin has replaced, which never come back. */
  replacedLetters: ReadonlySet<string>;
}

let sourceList: Set<string> | null = null;
let sources: string[] = [];

/** Every set of five letters that has a word using them all. */
function getLetterSets(): string[] {
  const wordlist = getWordlist();
  if (sourceList !== wordlist) {
    sourceList = wordlist;
    const sets = new Set<string>();
    for (const word of wordlist) {
      const letters = new Set(word);
      if (letters.size === QUICK_GAME_LETTERS) sets.add([...letters].sort().join(','));
    }
    sources = [...sets];
  }
  return sources;
}

const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;

export function sharedLetters(letters: string, mainLetters: readonly string[]): string[] {
  return letters.split(',').filter((letter) => mainLetters.includes(letter));
}

/** Whether a game has a suitable number of words, a pangram, and letters unlike that day's Sanakenno. */
export function isSuitable({ letters, center }: QuickGameLetters, rules: QuickGameRules): boolean {
  if (sharedLetters(letters, rules.mainLetters).length > QUICK_GAME_MAX_SHARED_LETTERS)
    return false;
  const list = letters.split(',');
  const words = puzzleWords(list, center, rules.blockedWords, {}, rules.extraWords);
  return (
    words.length >= QUICK_GAME_MIN_WORDS &&
    words.length <= QUICK_GAME_MAX_WORDS &&
    words.some((word) => isPangram(word, list))
  );
}

/** Draw a suitable game for a day. */
export function drawQuickGame(rules: QuickGameRules): QuickGameLetters | null {
  const sets = getLetterSets();
  if (sets.length === 0) return null;

  for (let i = 0; i < MAX_TRIES * 2; i += 1) {
    const letters = pick(sets);
    if (rules.replacedLetters.has(letters)) continue;
    // A letter set of another day may come back only when no unused one is found
    if (i < MAX_TRIES && rules.usedLetters.has(letters)) continue;
    const game = { letters, center: pick(letters.split(',')) };
    if (isSuitable(game, rules)) return game;
  }
  return null;
}
