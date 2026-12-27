import { getHelsinkiDateString, mergeIsDaily, type StatsRecord } from '@sanakenno/shared';

export function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function parseFrozenStats(raw: string | null | undefined): StatsRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StatsRecord;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export interface StateRowData {
  player_id: number;
  puzzle_number: number;
  found_words: string;
  score: number;
  hints_unlocked: string;
  started_at: number;
  total_paused_ms: number;
  score_before_hints: number | null;
  revealed: number;
  date: string | null;
  max_score: number;
  is_daily: number;
  played_at_date: string | null;
  elapsed_ms: number;
  frozen_stats_json: string | null;
  updated_at: string;
}

/** Merge two players' progress in one puzzle, keeping the `player_id` of `base`. */
export function mergeTwoStates(base: StateRowData, incoming: StateRowData): StateRowData {
  const words = new Set([
    ...parseJsonArray(base.found_words),
    ...parseJsonArray(incoming.found_words),
  ]);
  const hints = new Set([
    ...parseJsonArray(base.hints_unlocked),
    ...parseJsonArray(incoming.hints_unlocked),
  ]);
  const startedAt =
    base.started_at > 0 && incoming.started_at > 0
      ? Math.min(base.started_at, incoming.started_at)
      : Math.max(base.started_at, incoming.started_at);
  const date = base.date ?? incoming.date;
  const maxScore = Math.max(base.max_score, incoming.max_score);
  const score = Math.max(base.score, incoming.score);
  const hintsArr = [...hints].sort();
  const scoreBeforeHints =
    hintsArr.length === 0
      ? null
      : base.score_before_hints !== null && incoming.score_before_hints !== null
        ? Math.max(base.score_before_hints, incoming.score_before_hints)
        : (base.score_before_hints ?? incoming.score_before_hints);
  const startedSameDay =
    words.size > 0 &&
    startedAt > 0 &&
    date !== null &&
    getHelsinkiDateString(new Date(startedAt)) === date;
  const isDaily =
    words.size > 0 &&
    (startedSameDay ||
      mergeIsDaily(
        {
          puzzle_number: base.puzzle_number,
          date: base.date ?? '',
          best_rank: '',
          best_score: base.score,
          max_score: base.max_score,
          words_found: parseJsonArray(base.found_words).length,
          hints_used: parseJsonArray(base.hints_unlocked).length,
          elapsed_ms: base.elapsed_ms,
          is_daily: Boolean(base.is_daily),
          played_at_date: base.played_at_date ?? undefined,
        },
        {
          puzzle_number: incoming.puzzle_number,
          date: incoming.date ?? '',
          best_rank: '',
          best_score: incoming.score,
          max_score: incoming.max_score,
          words_found: parseJsonArray(incoming.found_words).length,
          hints_used: parseJsonArray(incoming.hints_unlocked).length,
          elapsed_ms: incoming.elapsed_ms,
          is_daily: Boolean(incoming.is_daily),
          played_at_date: incoming.played_at_date ?? undefined,
        },
      ));

  const baseFrozen = parseFrozenStats(base.frozen_stats_json);
  const incFrozen = parseFrozenStats(incoming.frozen_stats_json);
  const frozen = baseFrozen ?? incFrozen;
  const updatedAt = base.updated_at >= incoming.updated_at ? base.updated_at : incoming.updated_at;

  return {
    player_id: base.player_id,
    puzzle_number: base.puzzle_number,
    found_words: JSON.stringify([...words].sort()),
    score,
    hints_unlocked: JSON.stringify(hintsArr),
    started_at: startedAt,
    total_paused_ms: Math.max(base.total_paused_ms, incoming.total_paused_ms),
    score_before_hints: scoreBeforeHints,
    revealed: base.revealed || incoming.revealed ? 1 : 0,
    date,
    max_score: maxScore,
    is_daily: isDaily ? 1 : 0,
    played_at_date:
      base.played_at_date && incoming.played_at_date
        ? base.played_at_date <= incoming.played_at_date
          ? base.played_at_date
          : incoming.played_at_date
        : (base.played_at_date ?? incoming.played_at_date),
    elapsed_ms: Math.max(base.elapsed_ms, incoming.elapsed_ms),
    frozen_stats_json: frozen ? JSON.stringify(frozen) : null,
    updated_at: updatedAt,
  };
}
