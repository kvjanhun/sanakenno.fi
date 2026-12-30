# Spec 109 — Pikakenno: Saved Progress, Archive & Statistics

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Keep the first try of every Pikakenno day on all of the player's devices, and give Pikakenno its own archive and statistics, and the curator numbers of how it is played. Third of six specs (107–112).

## 2. Invariants & Non-Goals

- Only first tries are saved. Every merge, on the device and on the server, uses `mergeQuickDays`.
- The server trusts only its own words: it drops found words that the day's game does not have, counts the score itself, and never keeps more time than the found words give.
- Sanakenno's progress, statistics and streak do not change, and an older client works as before.
- The streak counts finished tries that began on the game's own day. Archived games count in every other number.
- The archive tells nothing about the letters of an unplayed day, because the clock is not running there.
- Progress that has been deleted never comes back from a request that was under way.
- Not here: achievements (112), extra words (113), the color of the clock (111).

## 3. Contract & Architecture

- Migration `0019-player-quick-days` creates `player_quick_days`, one row for each player and date.
- `POST /api/player/sync/quick-day` merges one try and returns the one that counts. `GET /api/player/sync` and `POST /api/player/auth/transfer/use` return `quick_days`, and the latter also accepts them.
- The device sends a try when it begins, when a word is found, when the clock stops and when the try ends.
- The archive needs no request: the calendar has one game per date, so the day's game tells the first one.
- `computeQuickStats` in shared gives the numbers of the statistics.
- `GET /api/admin/quick-games/stats?days=` gives tries begun and finished, the average result, time and words for each day, shown in a "Tilastot" tab of Pikakenno in the admin.

## 4. Acceptance Criteria

1. A try finished on one device is the result of the day on another, which can then only play for fun.
2. An unfinished try continues on another device with the time that was left.
3. Of two finished tries the one that ended first counts, whichever is sent first.
4. Unknown words, too many points and too much time are corrected by the server.
5. The archive shows played days by rank, opens any day from the first one, and does not show the letters of an unplayed day.
6. The statistics show games, streaks, average, words, pangrams, longest word, longest time and ranks from first tries only.
7. The admin sees the numbers of each day.
