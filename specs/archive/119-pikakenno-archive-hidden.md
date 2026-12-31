# Spec 119 — Pikakenno: Archive Waits for Buying

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Release Pikakenno without its archive, which may become a paid feature, and keep the archive working for later.

## 2. Invariants & Non-Goals

- Without the supporter features Pikakenno shows no archive and does not mention one. Sanakenno's archive does not change.
- Every played day is still saved and synced, and counts in the statistics and achievements.
- The admin's calendar and statistics do not change.

## 3. Contract & Architecture

- `isSupporterUnlocked` opens the archive, like extra words. `pnpm run dev` sets it, and production and staging do not.
- `GET /api/quick-game` answers `403` for a day before today while it is locked.

## 4. Acceptance Criteria

1. While locked, the top bar has no `"Arkisto"`, the archive can't be opened in another way, and the server refuses earlier days but gives today's game.
2. While unlocked, the archive works as before.
3. A game that is being played or has just ended at midnight stays on screen, also while locked.
