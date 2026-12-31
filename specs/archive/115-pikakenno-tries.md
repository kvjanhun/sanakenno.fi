# Spec 115 — Pikakenno: Tries and Revealing the Answers

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Let the player try the day's Pikakenno as many times as they want, count the tries, and end the day only when they reveal the answers. Replaces the rule that only the first try counts (Specs 108, 109 and 112).

## 2. Invariants & Non-Goals

- The day's result is its best run as a whole: the words, points and time of the one with the most points. The first of two equal runs stays. Numbers of different runs are never combined.
- The missed words stay hidden until the answers are revealed. Finding every word reveals the day, as nothing is left to try.
- Once a device knows of the reveal, its runs no longer count, and the day can be played for fun. A run that ended on another device before it heard of the reveal still counts, so that no result is lost.
- A try counts when it begins. Continuing one after a pause or a reload is the same try.
- A try that is open in two tabs is one try: the tab that is behind goes on from the other, and it ends once.
- An unfinished run stays on its device, since a new one can always be started. The number of tries, the best run and the reveal follow the player.
- Two devices playing offline at once keep the larger number of tries, not the sum.
- Extra words are collected from every try until the reveal.

## 3. Contract & Architecture

- `QuickDay` gains `tries` and `revealed_at`, and its run fields hold the best finished run (`finished_at` is null before one). `mergeQuickDays` combines two copies.
- `0019-player-quick-days` creates the columns too, as it has not run in production.
- The running try is in `sanakenno_quick_run_<date>` and is deleted with the other progress.
- The result has "Jaa päivän tulos", "Yritä uudestaan" and "Paljasta vastaukset", which asks first in the dialog that the archive of Sanakenno uses (`RevealDialog`).
- The share text ends its third line with the tries, such as `3 yritystä`.
- Statistics have the tries and the tries per day, and the admin the average. Achievement `quick_tries` ("Sisupussi") has the tiers 10, 50, 150, 400 and 1000.

## 4. Acceptance Criteria

1. A worse later run changes only the number of tries, and a better one replaces the whole result.
2. The missed words are not on the page before the reveal.
3. After the reveal a run changes nothing saved, also when the reveal came from another tab or device during it.
4. The share text has the best run and the tries, whichever run is on screen.
5. A reload during a run continues it as the same try.
6. The server merges tries, best run and reveal in any order of arrival, and rejects a reveal without a finished run.
7. The statistics, the achievement and the admin show the tries.
