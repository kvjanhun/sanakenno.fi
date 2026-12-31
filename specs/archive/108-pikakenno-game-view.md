# Spec 108 — The Pikakenno Game View

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Make Pikakenno a whole game at `/pikakenno`: the day's game, with the same top bar, keys, found words and settings as Sanakenno, a clock, rules of its own and a shareable result. Second of six specs (107–112).

## 2. Invariants & Non-Goals

- The first try of a day is the one that counts. After it the day can be played again for fun, which never changes the first try or the share text.
- The clock runs only while the player can see the letters: it stops, and the letters are covered, when the page is hidden, the window loses focus or a modal is open. A closed page continues later with the time that was left.
- No hints. Found words are only in the horizontal row. All three key layouts work.
- Settings are shared. The top bars of the two games link to each other.
- The daily board, its statistics, streak, achievements, telemetry and sync do not change.
- Not here: archive, statistics and sync of the first tries (109), the color of the clock (111), extra words (110), achievements (112).

## 3. Contract & Architecture

- `/pikakenno` and `/pika` serve the app, and the app shows `/pikakenno` in the address bar. While Pikakenno is closed the server redirects them to `/`. `App` routes by path; the admin stays at `#/admin`.
- The random game (`GET /api/supporter/quick-game`, `#/pika`, `sanakenno_quick_best`) is removed.
- Shared: `QuickDay` (the first try of a day), `mergeQuickDays` (a finished try beats an unfinished one, the one finished first beats a later one, and of two unfinished ones the longer wins), `quickRankForScore` with its own percentages (5, 10, 20, 30, 40, 50, 100) and the rank names of Sanakenno, and `buildQuickShareText`.
- Web: the first try is saved to `sanakenno_quick_<date>`, and recently fetched games to `sanakenno_quick_cache` for offline play. `useQuickGameStore` holds `phase`, `remainingSeconds`, `isReplay` and the game's `date` and `number`.
- `GameHeader`, `PlayAreaLayout`, `SharedModals` and the parts of the rules are shared by both games.

## 4. Acceptance Criteria

1. The day's game starts from a button, counts down, gives time for words, and ends when the time or the words run out.
2. The first try is stored, survives a reload in the middle with the time that was left, and is shown when the day is opened again.
3. A replay changes neither the stored first try nor the share text.
4. The clock stops and the letters are covered in the background, without focus and under a modal.
5. Both top bars link to the other game, and only when Pikakenno is open.
6. The keys work in all three layouts, and there is no list to expand and no hint.
7. `/pikakenno` and `/pika` open the game, and redirect to `/` when it is closed.
