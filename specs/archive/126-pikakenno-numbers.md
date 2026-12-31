# Spec 126 — Pikakenno: Numbers From Zero

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Number the daily Pikakenno so that 31 December 2026, its release day, is #0 and 1 January 2027 is #1.

## 2. Invariants & Non-Goals

- The number depends only on the date, not on when a database first filled its calendar, so a later release or a new database gives the same numbers.
- The calendar still begins on the first day it is asked for. Games, saved days and Sanakenno's numbers stay as they are.
- The number 0 is a real game everywhere: top bar, share text, statistics, extra words, archive and admin.

## 3. Contract & Architecture

- `dayNumber(date)` counts from a constant day. `getReachedQuickGameByNumber` accepts 0.
- `DailyQuickGameSchema.number` is nonnegative.
- The hidden archive lists the days from #0 to today.

## 4. Acceptance Criteria

1. The game is #0 until midnight in Helsinki on 31 December 2026, and #1 after it.
2. The top bar and the share text show "#0".
3. Extra words of game 0 can be fetched and saved.
4. The archive begins with #0 on 31 December 2026.
