# Spec 106: Pikakenno

Status: shipped
Branch: spec/105-106-queue
Execution: sequential
Depends on: Spec 105

## 1. Objective

Add Pikakenno, a game mode of its own for supporters: five letters against a clock that starts at one minute and grows with every word found. It is open where Spec 105's `isSupporterUnlocked()` is true and locked in production.

## 2. Invariants & Non-Goals

- The daily game keeps its seven letters. Pikakenno never reads or writes its board, timer, statistics, achievements, streak, telemetry or sync.
- A word has at least four letters, uses only the five letters and contains the center letter. The words are the game's normal list: Kotus minus blocked words plus accepted ones, without bonus words.
- Scoring is `scoreWord`, including the pangram bonus. A word adds 5 seconds, and one that uses all five letters adds 15.
- The clock stops while the page is hidden or another window is active, as the daily game's timer does (`useGameTimer`).
- The server picks a random game of 20–45 words, so its words may be sent as plain text: they are shown at the end and give nothing away about the daily game beyond the public word list.
- **Out of scope:** purchases, leaderboards, sharing, sync of the best score, slang mode.

## 3. Contract & Architecture

- **Shared Schemas / Logic (`@sanakenno/shared`):** `QuickGameSchema` (`{ center, letters, words, custom_words }`) and the constants of the clock.
- **Hono RPC Routes (`@sanakenno/server`):** `GET /api/supporter/quick-game`, `403` when locked, `Cache-Control: no-store`.
- **Frontend Slice (`@sanakenno/web`):** `features/quick-game/` at `#/pika`, loaded lazily, opened from a row in `SettingsModal` that only unlocked players see. It has a start, a game and a result view, and uses the existing `Honeycomb`, `MessageBar`, `GameControls` and `useKeyboard`. The best score is in `sanakenno_quick_best` on the device, and deleting local progress deletes it. A player who has them locked sees the daily game at `#/pika`.
- **Version History (`packages/shared/src/version-history.json`):** `Skip (locked in production)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **Integration (`tests/integration/quick-game.test.ts`):** games have five letters and 20–45 words that all follow the rules, leave out blocked and bonus words, and are refused when locked.
- [x] **UI Interaction (`tests/unit/quick-game.test.tsx`):** a found word adds points and time; time running out ends the game and lists the missed words; a better score is kept; the row in the settings shows only when unlocked; the daily game's stored state does not change, and its time is saved when Pikakenno opens.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot quick`):** start, game and result at 390px and 1280px.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
