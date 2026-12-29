import { z } from 'zod';

export const SupporterStatusResponseSchema = z.object({
  unlocked: z.boolean(),
});

export type SupporterStatusResponse = z.infer<typeof SupporterStatusResponseSchema>;

export const BonusWordsResponseSchema = z.object({
  puzzle_number: z.number().int().nonnegative(),
  /** Hashes only, so words that have not been found never leak. */
  word_hashes: z.array(z.string()),
});

export type BonusWordsResponse = z.infer<typeof BonusWordsResponseSchema>;
