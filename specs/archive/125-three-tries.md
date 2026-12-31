# Spec 125 — Pikakenno: Three Tries a Day

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Limit the day's Pikakenno to three tries, and show no words after a run while the day can still be tried. Replaces the unlimited tries of Spec 115.

## 2. Invariants & Non-Goals

- The day ends when the third try ends, when every word is found or when the player reveals the answers. All three set `revealed_at`, so there is one mark for an ended day.
- After that the day can be played for fun, as before.
- A try counts when it begins, and an unfinished one can be continued.
- A third try that runs on another device is not cut short by the end of the second one here. No new try begins, and the player can reveal the answers.
- Two devices that are offline at once can both have three tries. The number shown is never more than three.

## 3. Contract & Architecture

- `QUICK_GAME_MAX_TRIES` is 3. `mergeQuickDays` and the server never keep more.
- The stored run has the number of its try, so that only the third one ends the day.
- The result hides `"Löysit"`, the extra words and `"Jäi löytämättä"` until the day has ended. The statistics hide the longest word of a today that is still open.
- `quick_tries` ("Sisupussi") has the tiers 5, 25, 75, 200 and 500.

## 4. Acceptance Criteria

1. After the third try there is no new one, and the words are shown.
2. After the first and second try no found or missed word is on the page or in the statistics.
3. The best run stays the day's result, also when the third one is worse.
4. The rules, the start screen and the version note say three tries.
