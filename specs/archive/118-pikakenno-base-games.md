# Spec 118 — Pikakenno: Curated Games and Their Order

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Start Pikakenno with a solid base of curated games that is the same in every environment, and let the curator put the coming games in order.

## 2. Invariants & Non-Goals

- Only days after today can change. A day's game that players may have seen never moves.
- Each day still has exactly one game, and numbers belong to days, not to games.
- The rules for a day still hold when the calendar fills itself: 20–45 words, a word with every letter, and at most two letters in common with that day's Sanakenno. A move by the curator may break the last one, and the calendar shows it as a warning.
- The letters of coming games are not readable at a glance in this public repository, as with Sanakenno's.

## 3. Contract & Architecture

- `quick-game-base.ts` has 60 games in order. The calendar takes the first unused one that suits the day, and draws a game only when none does. Drawn games do not use the letters of the curated ones.
- The calendar is filled 50 days ahead, and up to 60 when the admin asks.
- `POST /api/admin/quick-games/:date/move` with `{ to, mode }`: `swap` trades the games of two days, and `insert` moves the days between them by one. `409` for today or earlier, `404` for a day outside the calendar. Each move is in the admin log.
- The admin's calendar has buttons for moving a game by one day, `"Siirrä"` for a chosen day in either way, and a view of 50 days.

## 4. Acceptance Criteria

1. The curated games are unique and suitable, and a new calendar uses them in order.
2. A curated game that no longer suits, for example after words were blocked, is skipped.
3. Both ways of moving give the expected order in both directions, and the moved game is what players get on the day.
4. Moves to or from today, the past or a day outside the calendar change nothing.
