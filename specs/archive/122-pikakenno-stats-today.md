# Spec 122 — Pikakenno: Statistics of Today and of All Games

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Show today's result apart from all games in Pikakenno's statistics, as the curator asked.

## 2. Invariants & Non-Goals

- Nothing new is saved. Sanakenno's statistics keep their two tabs.
- All games count the best run of each day, except that `"Pisin peliaika"` is the longest of all runs.

## 3. Contract & Architecture

- `StatsTabs` takes its tabs from the caller. `QuickStatsModal` has `"Tänään"`, `"Kaikki pelit"` and `"Saavutukset"`.
- `QuickTodayStats` shows the best run of the `Europe/Helsinki` day (points, words, time, rank, pangrams, longest word), the tries, and the most words, pangrams and time of any run of the day.

## 4. Acceptance Criteria

1. After a finished run of the day the statistics open on `"Tänään"`, and otherwise on `"Kaikki pelit"`.
2. The best run and the day's records are apart, and a worse run can raise the records.
3. Without a finished run `"Tänään"` says so.
