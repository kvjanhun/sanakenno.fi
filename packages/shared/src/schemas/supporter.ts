import { z } from 'zod';

export const SupporterStatusResponseSchema = z.object({
  unlocked: z.boolean(),
  /** Whether Pikakenno, which is free, is open. */
  quick_game: z.boolean(),
});

export type SupporterStatusResponse = z.infer<typeof SupporterStatusResponseSchema>;

export const BonusWordsResponseSchema = z.object({
  puzzle_number: z.number().int().nonnegative(),
  /** Hashes only, so words that have not been found never leak. */
  word_hashes: z.array(z.string()),
});

/** A game of Pikakenno. The words are plain text, because the game is played on the device. */
export const QuickGameSchema = z.object({
  center: z.string(),
  letters: z.array(z.string()),
  words: z.array(z.string()),
  /** The words that have no Kotus entry. */
  custom_words: z.array(z.string()),
});

export type QuickGame = z.infer<typeof QuickGameSchema>;

export type BonusWordsResponse = z.infer<typeof BonusWordsResponseSchema>;
