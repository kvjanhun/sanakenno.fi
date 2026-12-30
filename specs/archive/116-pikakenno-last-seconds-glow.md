# Spec 116 — Pikakenno: Glow of the Last Seconds

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Warn of the end of the time with a red pulsing glow around the letters during the last five seconds, with a setting that turns it off.

## 2. Invariants & Non-Goals

- The glow follows the clock: it is gone when a word adds time, during a pause and after the game. Sanakenno never has it.
- It does not move, resize or cover anything, and it does not depend on the chosen color.
- With reduced motion in the system settings the glow is steady.

## 3. Contract & Architecture

- `lastSecondsGlow`, on by default, is a `DisplayChoice` in `preferences.display` and syncs like the others.
- The settings show "Punainen hehku lopussa" only while Pikakenno is open.
- `QUICK_GAME_LAST_SECONDS` in shared, and `data-last-seconds` on the play area, which the CSS uses.

## 4. Acceptance Criteria

1. The glow is there from five seconds left and not before.
2. A found word that adds time removes it, and so does a pause.
3. It never shows when the setting is off, and the choice survives a reload and follows the player.
