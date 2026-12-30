import { EXTRA_WORDS_ACHIEVEMENT, scoreWord } from '@sanakenno/shared';
import { achievementUnlocked } from '../gameplay/announcements.js';
import { useUiStore } from '../gameplay/useUiStore.js';
import { countFoundBonusWords } from './bonus-storage.js';
import { queueBonusWordsSync } from './bonus-sync.js';

/** Show the points of a bonus word that was just found, announce a new tier and send the word. */
export function handleBonusWordFound(slot: number, word: string, allLetters: Set<string>): void {
  const ui = useUiStore.getState();
  ui.clearWordRejection();
  ui.resetGuessNudge();
  ui.showToast(`+${scoreWord(word, allLetters)}`, 'ok', 2500, 'Lisäsana!');

  const count = countFoundBonusWords();
  const reached = EXTRA_WORDS_ACHIEVEMENT.tiers.find((tier) => tier.target === count);
  if (reached) ui.enqueueAnnouncement(achievementUnlocked(EXTRA_WORDS_ACHIEVEMENT, reached));

  queueBonusWordsSync(slot);
}
