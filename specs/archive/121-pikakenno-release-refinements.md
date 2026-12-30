# Spec 121 — Pikakenno: Refinements before the Release

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Make earned achievements permanent and keep replaced games away, and finish the button between the games and the version note, as the curator asked on 30 December 2026.

## 2. Invariants & Non-Goals

- The day's result stays the best run as a whole. Only achievements and the longest time in the statistics look at the other runs.
- The daily, reveal and replay rules do not change. Runs for fun still save nothing.
- Pikakenno is unreleased, so its tables change in the migrations that create them (0018, 0019).

## 3. Contract & Architecture

- `QuickDay` has `most_words`, `most_pangrams` and `longest_ms`: the most that any finished run of the day has had. `mergeQuickDays` takes the larger ones, and the server limits them to what the whole game has and never below the best run.
- `computeQuickStats` returns `most`, from which `evaluateQuickAchievements` takes words and words with every letter. `longestMs` is the longest of all finished runs, in the achievement and in the statistics.
- `quick_games_replaced` holds the letters of games that the admin has replaced by drawing or typing another. The calendar and the drawing leave them out. Moving a game or changing only its center replaces nothing.
- `GameHeader` puts the link before the name, and `.game-link` in `tokens.css` draws its border.

## 4. Acceptance Criteria

1. A better run with fewer words, fewer words with every letter or less time lowers no achievement, in either order of merging and through the server.
2. The letters of a replaced game do not come back when the calendar is filled or a game is drawn.
3. The link is on the left of the name with more space than before, and nothing is cut off at 320, 360, 375, 390 and 1280 px with a number of three digits.
4. The border is thinner than a pixel, goes from red through orange to gold, turns once in 60 seconds, and stands still with reduced motion.
5. Version 2026.12.11 has the date 31.12.2026 and the curator's new first line.
