import { z } from 'zod';
import { CONTROL_LAYOUTS, THEME_IDS } from '../auth-types.js';
import { MAX_WORD_LENGTH } from '../finnish.js';

export const HintPangramDetailSchema = z.object({
  length: z.number().int().nonnegative(),
  first_letter: z.string().min(1).max(1),
});

export const HintDataSchema = z.object({
  word_count: z.number().int().nonnegative(),
  pangram_count: z.number().int().nonnegative(),
  by_letter: z.record(z.string(), z.number().int().nonnegative()),
  by_length: z.record(z.string(), z.number().int().nonnegative()),
  by_pair: z.record(z.string(), z.number().int().nonnegative()).optional().default({}),
  matrix: z.record(z.string(), z.record(z.string(), z.number().int().nonnegative())).optional(),
  pangram_details: z.array(HintPangramDetailSchema).optional(),
  suffixes: z.record(z.string(), z.number().int().nonnegative()).optional(),
});

export const StatsRecordSchema = z.object({
  puzzle_number: z.number().int().nonnegative(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  best_rank: z.string().min(1),
  best_score: z.number().int().nonnegative(),
  max_score: z.number().int().nonnegative().optional().default(0),
  words_found: z.number().int().nonnegative().optional().default(0),
  hints_used: z.number().int().nonnegative().optional().default(0),
  elapsed_ms: z.number().int().nonnegative().optional().default(0),
  longest_word: z.string().optional(),
  pangrams_found: z.number().int().nonnegative().optional(),
  best_no_hint_score: z.number().int().nonnegative().optional(),
  is_daily: z.boolean().optional(),
  played_at_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  long_words_count: z.number().int().nonnegative().optional(),
});

export const PlayerStatsSchema = z.object({
  records: z.array(StatsRecordSchema).max(5000),
  version: z.literal(1).optional().default(1),
});

export const PuzzleStateSchema = z.object({
  puzzle_number: z.number().int().nonnegative(),
  found_words: z.array(z.string().max(MAX_WORD_LENGTH)).max(2000),
  score: z.number().int().nonnegative().optional().default(0),
  hints_unlocked: z.array(z.string()).max(20).optional().default([]),
  started_at: z.number().int().nonnegative().optional().default(0),
  total_paused_ms: z.number().int().nonnegative().optional().default(0),
  score_before_hints: z.number().int().nonnegative().nullable().optional().default(null),
  revealed: z.boolean().optional().default(false),
  elapsed_ms: z.number().int().nonnegative().optional(),
});

const isDate = (value: string) => !Number.isNaN(Date.parse(value));

/** A choice this version does not know is dropped, and the others are kept. */
const displayChoice = <T extends z.ZodTypeAny>(value: T) =>
  z
    .object({ value, chosenAt: z.string().refine(isDate) })
    .optional()
    .catch(undefined);

const DisplaySettingsSchema = z.object({
  controlLayout: displayChoice(z.enum(CONTROL_LAYOUTS)),
  colorIcons: displayChoice(z.boolean()),
  rankBar: displayChoice(z.boolean()),
  leftHanded: displayChoice(z.boolean()),
  lastSecondsGlow: displayChoice(z.boolean()),
  acceptBorder: displayChoice(z.boolean()),
  deleteBorder: displayChoice(z.boolean()),
});

export const PlayerPreferencesSchema = z.object({
  themeId: z.enum(THEME_IDS).optional().catch(undefined),
  themeChosen: z.literal(true).optional().catch(undefined),
  themeChosenAt: z.string().refine(isDate).optional().catch(undefined),
  themePreference: z.enum(['light', 'dark', 'system']).optional().catch(undefined),
  hintNudgeDismissed: z.boolean().optional().catch(undefined),
  display: DisplaySettingsSchema.optional().catch(undefined),
  updated_at: z.string().min(1).refine(isDate, 'Virheellinen aikaleima'),
});

/** What counts of a Pikakenno day. */
export const QuickDaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  number: z.number().int().nonnegative(),
  tries: z.number().int().min(1).max(10_000),
  found: z.array(z.string().max(MAX_WORD_LENGTH)).max(200),
  score: z.number().int().nonnegative(),
  max_score: z.number().int().nonnegative(),
  word_count: z.number().int().nonnegative(),
  elapsed_ms: z.number().int().nonnegative(),
  played_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  finished_at: z.number().int().positive().nullable(),
  revealed_at: z.number().int().positive().nullable(),
  most_words: z.number().int().nonnegative(),
  most_pangrams: z.number().int().nonnegative(),
  longest_ms: z.number().int().nonnegative(),
});

export const SyncPayloadSchema = z.object({
  stats: PlayerStatsSchema,
  puzzle_states: z.array(PuzzleStateSchema).max(5000),
  preferences: PlayerPreferencesSchema.nullable().optional(),
  quick_days: z.array(QuickDaySchema).max(5000).optional(),
});
