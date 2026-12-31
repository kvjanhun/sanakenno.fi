import type { QuickDay } from './quick-game.js';
/**
 * Authentication and sync types shared between web and server.
 */

import type { PlayerStats } from './stats.js';

/** Storage key where the player auth token is persisted. */
export const AUTH_TOKEN_STORAGE_KEY = 'sanakenno_auth_token';

/** Wire shape for a puzzle state in sync requests and responses. */
export interface SyncPuzzleState {
  puzzle_number: number;
  found_words: string[];
  score: number;
  hints_unlocked: string[];
  started_at: number;
  total_paused_ms: number;
  score_before_hints: number | null;
  revealed?: boolean;
  elapsed_ms?: number;
}

/** Combined gameplay progress snapshot pushed by web after an accepted word. */
export interface SyncProgressPayload extends SyncPuzzleState {
  date: string;
  max_score: number;
  best_no_hint_score?: number;
  is_daily?: boolean;
  played_at_date?: string;
  elapsed_ms?: number;
}

/** Valid identifiers for the color palette ("Väriteema") selection. */
export const THEME_IDS = [
  'aamu',
  'yo',
  'meri',
  'metsa',
  'ruusu',
  'puolukka',
  'hehku',
  'kanerva',
  'mono',
  'moni',
] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export const DEFAULT_THEME_ID: ThemeId = 'moni';

export type ThemePreference = 'light' | 'dark' | 'system';

/** Where the keys of the game are: below the honeycomb, beside it, or beside the typed word. */
export const CONTROL_LAYOUTS = ['below', 'side', 'word'] as const;
export type ControlLayout = (typeof CONTROL_LAYOUTS)[number];

/** A setting the player has touched, with the time, because `updated_at` covers other saves too. */
export interface DisplayChoice<T> {
  value: T;
  chosenAt: string;
}

/** Display settings the player has touched. A missing one is on its default. */
export interface DisplaySettings {
  controlLayout?: DisplayChoice<ControlLayout>;
  colorIcons?: DisplayChoice<boolean>;
  rankBar?: DisplayChoice<boolean>;
  /** The game keys are mirrored, so that the ones used most are on the left. */
  leftHanded?: DisplayChoice<boolean>;
  /** The letters of Pikakenno glow red when the time is about to end. */
  lastSecondsGlow?: DisplayChoice<boolean>;
  /** The green color of accept and the red one of delete in Pikakenno, borders at first. */
  acceptBorder?: DisplayChoice<boolean>;
  deleteBorder?: DisplayChoice<boolean>;
}

/**
 * Player-scoped display preferences, synced across devices via the account.
 */
export interface PlayerPreferences {
  themeId?: ThemeId;
  /** Set when the player picked `themeId`. An unmarked `hehku` counts as not chosen. */
  themeChosen?: true;
  /** When `themeId` was picked, which `updated_at` does not tell: every other save moves it. */
  themeChosenAt?: string;
  themePreference?: ThemePreference;
  hintNudgeDismissed?: boolean;
  display?: DisplaySettings;
  updated_at: string;
}

/** Full sync payload returned by GET /api/player/sync and POST /api/player/auth/transfer/use. */
export interface SyncPayload {
  /** The played days of Pikakenno. */
  quick_days?: QuickDay[];
  stats: PlayerStats;
  puzzle_states: SyncPuzzleState[];
  preferences?: PlayerPreferences | null;
}
