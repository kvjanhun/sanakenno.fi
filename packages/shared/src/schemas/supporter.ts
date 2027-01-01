import { z } from 'zod';
import { MAX_WORD_LENGTH } from '../finnish.js';

export const SupporterStatusResponseSchema = z.object({
  unlocked: z.boolean(),
  /** Whether Pikakenno, which is free, is open. */
  quick_game: z.boolean(),
  /** Whether this player sees only the free palettes and cannot choose the other colors. */
  themes_locked: z.boolean(),
  /** Whether a payment provider is currently configured for unlocking supporter perks. */
  checkout_available: z.boolean().optional(),
  /** ISO or SQLite UTC timestamp when permanent supporter access started, or null. */
  supporter_since: z.string().nullable().optional(),
});

export type SupporterStatusResponse = z.infer<typeof SupporterStatusResponseSchema>;

export const SUPPORTER_RETURN_PATHS = ['/', '/pikakenno'] as const;

export const SupporterCheckoutRequestSchema = z.object({
  amount_cents: z.number().int().min(100).max(500_000).optional(),
  return_path: z.enum(SUPPORTER_RETURN_PATHS).optional(),
});

export type SupporterCheckoutRequest = z.infer<typeof SupporterCheckoutRequestSchema>;

const HTTP_URL_SCHEME = /^https?:\/\//i;

export const SupporterCheckoutResponseSchema = z.object({
  checkout_url: z
    .string()
    .url()
    .refine((url) => HTTP_URL_SCHEME.test(url), 'Checkout URL must use http or https'),
  /** Returned only by the staging/dev demo provider. */
  demo_token: z.string().min(1).optional(),
});

export type SupporterCheckoutResponse = z.infer<typeof SupporterCheckoutResponseSchema>;

export const SupporterDemoCompleteSchema = z.object({
  token: z.string().min(1).max(512),
});

export type SupporterDemoComplete = z.infer<typeof SupporterDemoCompleteSchema>;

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
