# Spec 100: Optional Compact Game Controls

Status: shipped
Branch: spec/98-101-queue
Execution: sequential
Depends on: Spec 99

## 1. Objective

Two optional layouts for the game controls save vertical space: "Kennon vieressä" (keys beside the comb) and "Sanan vieressä" (a word bar above it).

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - "Kennon alla", the current row, stays the default and does not change.
  - The keys work as now in every layout: they act on press, a mouse press does not move focus, holding "Poista" for 400 ms clears the word, and all keys but "Jaa" are disabled when every word is found.
  - Physical keyboard play does not change.
- **Explicit Non-Goals:** a left-handed mirror, syncing the choice, and gestures.

## 3. Contract & Architecture

- **Frontend Slice (`@sanakenno/web`):**
  - `SettingsModal`: "Pelipainikkeet" with three choices, each with a small drawing. Saved only on the device, in `localStorage`, and never in player data.
  - **Kennon vieressä** saves 56 px.
    - Right: "Poista" (top) and "OK" (bottom) have a hexagon side toward the comb and a rounded rectangle on the outer side, with "Sekoita" between them as a rectangle.
    - Left: "Palauta viimeisin sana" (top) and "Jaa" (bottom) as small rounded rectangles.
    - Keys are 14 px from the letters, twice the 7 px between letters. The hexagon side is a cell of radius 38 where letters have 46.
    - "Poista" and "OK" are about 88 × 76 px at 390px. On narrow phones the comb moves left, so that no key is under 44 px at 360px.
  - **Sanan vieressä** saves 48 px: "Sekoita", a field with the word and "Poista" inside it, and "OK" on one line above the comb. Words over 8 letters shrink to fit. "Jaa" moves beside "Kaikki" above the found words.
  - "Palauta viimeisin sana" puts the last submitted word back in place of the typed one, whether it was accepted or not. It is disabled until a word has been submitted on this board. The word is not saved.
- **Version History:** `Player-facing (Finnish bullets):`
  - Kaksi uutta tilaa säästävää painikeasettelua asetuksissa

## 4. Acceptance Criteria & Verification

- [x] **UI Interaction:** in each layout, delete, hold to clear, shuffle, share and accept work by pointer and by keyboard focus.
- [x] **UI Interaction:** recall brings back an accepted and a rejected word, and is disabled on a new board.
- [x] **UI Interaction:** the layout survives a reload, and is not in the synced preferences.
- [x] **Visual Inspection:** all three layouts at 360px, 390px & 1280px, both themes, with an empty, a short and a 15-letter word, and with all words found.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
