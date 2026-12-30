# Spec 117 — Pikakenno: Release for Everyone

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Release Pikakenno to every player with version 2026.12.11, and leave out everything that waits for buying.

## 2. Invariants & Non-Goals

- Pikakenno, its archive, statistics and achievements are open to everyone without a setting on the server.
- Neither game mentions extra words to a player, on staging either. The admin keeps the `"Lisäsanaksi"` choice, so that the curator can collect words.
- Choosing a color stays free and visible. The lock stays off.
- The supporter code stays in place for later work.

## 3. Contract & Architecture

- `isQuickGameOpen` is true unless `QUICK_GAME_OPEN=false`, which closes Pikakenno if something goes wrong.
- `isSupporterUnlocked` depends only on `SUPPORTER_PREVIEW=true`. `pnpm run dev` sets it, and staging does not.
- A player whose device has no stored status and can't reach `GET /api/supporter` is not shut out of Pikakenno.
- `version-history.json` has the curator's heading and lines for 2026.12.11.

## 4. Acceptance Criteria

1. Without any settings `/pikakenno`, `/pika`, `/api/quick-game` and the links between the games work, and `QUICK_GAME_OPEN=false` closes them.
2. With `APP_ENV=staging` alone the supporter features are locked.
3. No view of either game has the word "lisäsana" while they are locked.
