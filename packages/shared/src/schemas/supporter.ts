import { z } from 'zod';
import { MAX_WORD_LENGTH } from '../finnish.js';

export const SupporterStatusResponseSchema = z.object({
  unlocked: z.boolean(),
  /** Whether Pikakenno, which is free, is open. */
  quick_game: z.boolean(),
  /** Whether this player sees only the automatic color, and cannot choose one. */
  themes_locked: z.boolean(),
});

export type SupporterStatusResponse = z.infer<typeof SupporterStatusResponseSchema>;

export const BonusWordsResponseSchema = z.object({
  puzzle_number: z.number().int().nonnegative(),
  /** Hashes only, so words that have not been found never leak. */
  word_hashes: z.array(z.string()),
});

export type BonusWordsResponse = z.infer<typeof BonusWordsResponseSchema>;

export const EXTRA_WORDS_GAMES = ['sanakenno', 'pikakenno'] as const;

export type ExtraWordsGame = (typeof EXTRA_WORDS_GAMES)[number];

/** Found extra words by puzzle: what a device has when sent, and all that is saved when answered. */
export const ExtraWordsSyncSchema = z.object({
  puzzles: z
    .array(
      z.object({
        game: z.enum(EXTRA_WORDS_GAMES),
        puzzle_number: z.number().int().nonnegative(),
        words: z.array(z.string().min(1).max(MAX_WORD_LENGTH)).max(500),
      }),
    )
    .max(2000),
});

export type ExtraWordsSync = z.infer<typeof ExtraWordsSyncSchema>;
