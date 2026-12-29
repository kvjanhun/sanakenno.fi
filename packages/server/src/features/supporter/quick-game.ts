import {
  isPangram,
  QUICK_GAME_LETTERS,
  QUICK_GAME_MAX_WORDS,
  QUICK_GAME_MIN_WORDS,
  type QuickGame,
} from '@sanakenno/shared';
import { filterCustomWords, getWordlist, puzzleWords } from '../puzzle/wordlist.js';

/** About a third of the tries give a game of the right size. */
const MAX_TRIES = 200;

let sourceList: Set<string> | null = null;
let sources: string[] = [];

/** Words with exactly five different letters. Each of them names a letter set to try. */
function getSourceWords(): string[] {
  const wordlist = getWordlist();
  if (sourceList !== wordlist) {
    sourceList = wordlist;
    sources = [...wordlist].filter((word) => new Set(word).size === QUICK_GAME_LETTERS);
  }
  return sources;
}

const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;

/** Make a random game with a suitable number of words, at least one of them with every letter. */
export function createQuickGame(blockedWords: string[], extraWords: string[]): QuickGame | null {
  const sourceWords = getSourceWords();
  if (sourceWords.length === 0) return null;

  for (let i = 0; i < MAX_TRIES; i += 1) {
    const letters = [...new Set(pick(sourceWords))].sort();
    const center = pick(letters);
    const words = puzzleWords(letters, center, blockedWords, {}, extraWords);
    if (
      words.length >= QUICK_GAME_MIN_WORDS &&
      words.length <= QUICK_GAME_MAX_WORDS &&
      words.some((word) => isPangram(word, letters))
    ) {
      return { center, letters, words, custom_words: filterCustomWords(words) };
    }
  }
  return null;
}
