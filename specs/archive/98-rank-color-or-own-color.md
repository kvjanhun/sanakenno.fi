# Spec 98: Rank Color or Own Color

Status: shipped
Branch: spec/98-101-queue
Execution: sequential
Depends on: Spec 97

## 1. Objective

The player chooses between "Arvon mukaan", where one color follows the rank, and "Oma väri", one of the six existing colors. This replaces the multi-color look, which the curator finds too colorful.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - `moni` stays the palette id and the default. It now means "Arvon mukaan", so Invariant 11 (merging, `themeChosen`) and the server do not change.
  - Rank limits, scoring and the message colors do not change. The rank's name is still shown next to its color.
  - Gradients and shadows of the comb, keys and bars stay.
- **Changes to earlier specs:** the "one job per color" table in `PROJECT_MAP.md` goes away. Blue for pressing, orange for the center and violet for hints become the rank color. Pangrams (orange), messages, errors, medals and tiers keep their colors, and so do the found marks in the hint matrix.
- **Explicit Non-Goals:** free color picking, new swatches, syncing the new switch.

## 3. Contract & Architecture

- **Shared Schemas / Logic:** none.
- **Frontend Slice (`@sanakenno/web`):**
  - In `moni`, the center cell, accept button, other filled buttons, links, selected states, counts ("34/34 sanaa jäljellä", "N löydettyä sanaa"), the typed center letter and the cursor use the color of the current rank. The color changes with the bar when the rank rises, and at once when another board loads.
  - Each rank gets a fill, a text on the fill and a text color in `tokens.css`, for light and dark. Text has at least 4.5:1 contrast, and the large center letter and icons at least 3:1.
  - Rank 0 ("Etsi sanoja!") changes from grey to honey yellow (`#f2b01e` light, `#ffc53d` dark) with dark text on it. It is the only rank with dark text.
  - `SettingsModal`: "Arvon mukaan" and "Oma väri" side by side. The six swatches show only under "Oma väri". Choosing "Oma väri" restores the last own color on this device, or Yö if there is none.
  - Under "Oma väri", the switch "Etenemispalkki arvon värissä" keeps the bar and the rank dots in rank colors. It is saved only on the device and is off until switched on, so the look of players who already use one color does not change.
  - `ThemeSelector` offers the same choices.
- **Version History:** `Player-facing (Finnish bullets):`
  - Pelin väri vaihtuu tason mukaan tai on oma valintasi

## 4. Acceptance Criteria & Verification

- [x] **Unit:** the contrast test covers fill, text on fill and text for all eight ranks in both themes.
- [x] **UI Interaction:** swatches are hidden under "Arvon mukaan" and shown under "Oma väri". The last own color comes back. The bar switch survives a reload and is not in the synced preferences.
- [x] **UI Interaction:** a rank rise during play changes the center color, and loading another board shows that board's rank.
- [x] **Visual Inspection:** game, settings, archive, statistics, hints and rules at 390px & 1280px, both themes, at rank 0 and at two other ranks.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
