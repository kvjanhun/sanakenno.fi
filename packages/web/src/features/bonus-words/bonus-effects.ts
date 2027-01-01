import {
  EXTRA_WORDS_ACHIEVEMENT,
  QUICK_EXTRA_WORDS_ACHIEVEMENT,
  scoreWord,
  type AchievementDefinition,
  type ExtraWordsGame,
} from '@sanakenno/shared';
import { achievementUnlocked } from '../gameplay/announcements.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { countFoundBonusWords, type BonusPuzzle } from './bonus-storage.js';
import { queueBonusWordsSync } from './bonus-sync.js';

const ACHIEVEMENTS: Record<ExtraWordsGame, AchievementDefinition> = {
  sanakenno: EXTRA_WORDS_ACHIEVEMENT,
  pikakenno: QUICK_EXTRA_WORDS_ACHIEVEMENT,
};

/** Show the points of a bonus word that was just found. */
export function showBonusWordPoints(
  word: string,
  allLetters: Set<string> | string[],
  game?: ExtraWordsGame,
): void {
  const ui = useUiStore.getState();
  ui.clearWordRejection();
  ui.resetGuessNudge();
  const label = game === 'pikakenno' ? 'Lisäsana, ei lisäaikaa' : 'Lisäsana!';
  ui.showToast(`+${scoreWord(word, allLetters)}`, 'ok', 2500, label);
}

/** Show the points of a bonus word that was just saved, announce a new tier and send the word. */
export function handleBonusWordFound(
  puzzle: BonusPuzzle,
  word: string,
  allLetters: Set<string> | string[],
): void {
  showBonusWordPoints(word, allLetters, puzzle.game);

  const count = countFoundBonusWords(puzzle.game);
  const achievement = ACHIEVEMENTS[puzzle.game];
  const reached = achievement.tiers.find((tier) => tier.target === count);
  if (reached) useUiStore.getState().enqueueAnnouncement(achievementUnlocked(achievement, reached));

  queueBonusWordsSync(puzzle);
}
