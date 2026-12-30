import { z } from 'zod';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const QuickGameDateQuerySchema = z.object({ date: isoDate.optional() });

/** A day's Pikakenno. The words are plain text, because the game is played on the device. */
export const DailyQuickGameSchema = z.object({
  /** 1 on the first day of the calendar, and one more on every day after it. */
  number: z.number().int().positive(),
  date: isoDate,
  center: z.string(),
  letters: z.array(z.string()),
  words: z.array(z.string()),
  /** The words that have no Kotus entry. */
  custom_words: z.array(z.string()),
  max_score: z.number().int().nonnegative(),
});

export type DailyQuickGame = z.infer<typeof DailyQuickGameSchema>;

export const AdminQuickGamesQuerySchema = z.object({
  start: isoDate.optional(),
  days: z.coerce.number().int().min(1).max(60).optional(),
});

export const AdminQuickGamePreviewQuerySchema = z.object({ letters: z.string() });

export const AdminQuickGameSavePayloadSchema = z.object({
  letters: z.string(),
  center: z.string(),
  force: z.boolean().optional(),
});

export const AdminQuickGameMovePayloadSchema = z.object({
  /** The day that gets the game. */
  to: isoDate,
  /** Trade games with that day, or go in there and move the days between by one. */
  mode: z.enum(['swap', 'insert']),
});

export type AdminQuickGameMovePayload = z.infer<typeof AdminQuickGameMovePayloadSchema>;

export const AdminQuickStatsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).optional(),
});

/** How the players of a day did. The averages are of those who have finished a run. */
export interface AdminQuickStatsDay {
  date: string;
  number: number;
  started: number;
  finished: number;
  /** Players who found every word. */
  full: number;
  /** Percent of the maximum score. */
  average_result: number;
  average_words: number;
  average_ms: number;
  average_tries: number;
}

/** A day in the admin's calendar of Pikakenno. */
export interface AdminQuickGame {
  number: number;
  date: string;
  is_today: boolean;
  /** Only days after today can be changed. */
  editable: boolean;
  letters: string[];
  center: string;
  words: string[];
  max_score: number;
  pangram_count: number;
  /** Letters that the same day's Sanakenno also has. */
  shared_letters: string[];
}
