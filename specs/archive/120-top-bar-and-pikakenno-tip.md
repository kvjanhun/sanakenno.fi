# Spec 120 — Balanced Top Bar and a Tip about Pikakenno

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Put the name of the game in the middle of the top bar again, and tell Sanakenno's players about Pikakenno with a bubble that points to its button.

## 2. Invariants & Non-Goals

- Both games have the same bar: archive (when open) and statistics on the left, the name, number and a round button to the other game in the middle, rules and settings on the right.
- The tip looks like the hint nudge: `"Kokeile uutta Pikakennoa!"`, a button, an X and `"Älä näytä uudelleen."`, and it goes away in 8 seconds.
- It shows at most once per `Europe/Helsinki` day, only in Sanakenno and only while Pikakenno is open.
- It never shows to a player who has begun a Pikakenno, on this device or one it is synced with, nor after the box is checked.
- It does not cover a modal, the rank list, an announcement or the hint nudge, and does not move anything.
- The tip's choices stay on the device.

## 3. Contract & Architecture

- `GameHeader` takes `tip`, which it places under the link. `QuickGameTip` decides when to show.
- `sanakenno_quick_tip_shown_date` and `sanakenno_quick_tip_dismissed` in local storage.

## 4. Acceptance Criteria

1. The name with its button is in the middle at 320, 360, 390 and 1280 px, and nothing is cut off.
2. The tip shows once a day and again on the next one, also when the page has stayed open.
3. The box, a begun Pikakenno, or closed Pikakenno keep it away.
4. While something else is open the tip waits, without using up the day.
