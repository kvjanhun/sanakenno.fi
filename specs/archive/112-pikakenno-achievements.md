# Spec 112 — Pikakenno: Achievements

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Give Pikakenno achievements of its own, shown in its statistics and announced when a tier is reached. Last of the Pikakenno specs (107–113).

## 2. Invariants & Non-Goals

- Only finished first tries count, with the numbers of `computeQuickStats`. Replays change nothing.
- Sanakenno's achievements, their order and their targets do not change, and neither game counts in the other's.
- The extra words achievement is listed only for supporters, like in Sanakenno.
- No new request, table or synced value: the achievements follow from the synced first tries.
- Tiers reached through a sync from another device are listed but not announced.

## 3. Contract & Architecture

- `QUICK_ACHIEVEMENT_DEFINITIONS` and `evaluateQuickAchievements(stats, extraWords?)` in shared `achievements.ts`:

| Id | Title | Counts | Tiers |
| --- | --- | --- | --- |
| `quick_streak` | Pikainen tapa | Longest daily streak | 7, 30, 60, 120, 365 |
| `quick_words` | Sanaryöppy | Found words | 50, 250, 1000, 2500, 5000 |
| `quick_pangrams` | Täyskäsi | Words with all five letters | 5, 20, 50, 125, 365 |
| `quick_full` | Putipuhdas | Games with every word found | 1, 3, 10, 25, 50 |
| `quick_time` | Lisäajalla | Longest game in seconds | 90, 120, 150, 180, 240 |

- `AchievementsList` takes evaluated achievements, so both games use it.
- `QuickStatsModal` has the tabs "Yhteenveto" and "Saavutukset".
- The store compares the achievements before and after a first try is finished and announces new tiers over the result.

## 4. Acceptance Criteria

1. The tab lists the five achievements with progress from first tries only, also before the first game.
2. A supporter also sees the extra words achievement, and others do not.
3. Finishing a first try that reaches a tier announces it on the result, once.
4. Finishing a replay, or a first try that another tab has already finished, announces nothing.
5. The statistics of Sanakenno look and count as before.
