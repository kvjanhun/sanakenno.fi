# Spec 96: Flat Surfaces & Scouted Polish

Status: shipped
Branch: spec/86-91-queue
Execution: sequential
Depends on: Spec 95

## 1. Objective

Remove the last glossy shading from the `moni` palette, and make the small fixes found in two scouting rounds. The curator approved the mockup, page "Round 7" on the design canvas.

**Reference:** a working prototype of this spec and Spec 97 is `multi-color-polish/round7-scouting.patch` in the project's shared files, made against commit `950f047`. Use it for sizes and values, but do not apply it as it is: it has no tests, checks the palette id in several components, and lets some changes reach other palettes. Where it differs from a spec, the spec wins.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - The color jobs of Spec 92, as changed by Spec 97.
  - In the six other palettes only the changes marked "every palette" below are visible.
  - The hint matrix shows only what the player can already know: a dot marks words that the player has found.
  - Text has at least 4.5:1 contrast, and bars and marks at least 3:1. Unreached marks are exempt, as in Spec 92.
- **Explicit Non-Goals:** changing the layout of the game view, the size of the letters or keys, or the press animations. New rank colors.
- **Considered and rejected:** a color legend in the archive, and one combined bar for rank statistics. Both add more clutter than information.

## 3. Contract & Architecture

### Flat surfaces, only `moni`

**Taken back on 2026-12-28:** the curator saw this section on staging and does not want it. The honeycomb, keys and bars of `moni` have the same gradients and shadows as before this spec. The other sections stay.

- `--color-hex-hi`, `--color-hex-lo` and `--color-hex-stroke` are all `#e9ecf1` in light and `#303236` in dark.
- The center cell and the submit key have no gradient on top of them, and the keys have no border, gloss or shadow.
- The bars in the game, statistics and achievements have no gradient or shadow on their fill. Put the shading in a role, so that the components do not check the palette.

### Game view

| Change | Where | Palettes |
| ------ | ----- | -------- |
| A medal that can still be reached is a disc in `--color-mark-open` with the star cut out of it, in place of a plain disc | `NoHintMark` | `moni` |
| A cell of the opened matrix whose words are all found has a 5px dot: green in `moni`, the accent color in the six others (`--color-success` already does this). A cell that never had words keeps the faint dot | `HintMatrixTable` | Every palette |
| The next rank's row says how many points are missing, "vielä 42 p.", in small `--color-text-secondary` text before its limit. No row has it at Täysi kenno | `RankProgress` | Every palette |
| The row of found words fades out over its last 28px, with the same space after the last word so that it is never faded at the end | `FoundWords` | Every palette |
| Täysi kenno shows a purple honeycomb with an orange center instead of `approval`. The file is `multi-color-polish/full-comb.svg`. Delete `approval.svg` if nothing else uses it | `Celebration` | `moni` |

### Other views

| Change | Where | Palettes |
| ------ | ----- | -------- |
| Section headings in normal case, 14px bold. "Saavutetut tasot" 12px bold. Tier pills in normal case, 10.5px | `StatsModal`, `AchievementsList`, `SettingsModal`, `VersionHistoryModal`, `SyncModal`, `SyncModalSubViews` | Every palette |
| Finnish number style: "2 089", "2 089 / 2 500" and "50 %" with a space | `StatsModal`, `AchievementsList` | Every palette |
| No icon beside the heading "Kaikki pelit", since every tile has its own | `StatsModal` | `moni` |
| "Pisin sana" gets the `ruler` icon and a 13px bold word | `StatsModal` | `moni` |
| Names of reached tiers in primary text. The color stays in the dots, the line and the pill | `AchievementsList` | `moni` |
| The letters of the selected day are 30 × 34px hexagons, the center letter in `--color-center-tile` | `ArchiveDayPanel` | `moni` |
| On a 320px screen "Kenno #53 · Pitkä" stays on one line, or drops the difficulty if it does not fit | `ArchiveDayPanel` | Every palette |
| Automaattinen, Vaalea and Tumma have a 14px circle: half white and half black, white, and black, with a 1px grey edge. Put the colors in tokens. Delete `automatic`, `landscape` and `night-landscape` if nothing else uses them | `SettingsModal` | `moni` |
| "Monivärinen" has the same 1.5px selected ring as the buttons below it | `ThemeSelector` | `moni` |
| The reset row has the red line icon instead of the purple `full-trash` | `SyncModal` | `moni` |
| Version numbers in primary text, since blue is for what can be pressed | `VersionHistoryModal` | `moni` |

- **Added while building:** the circles of Automaattinen, Vaalea and Tumma are in a new component, `ModeIcon`. `formatFinnishNumber` in the shared package groups thousands, and also replaces the helper that the announcements had. `approval.svg` stays, because the achievement "Täysi kenno" uses it. In light Hehku the accent-colored matrix dot has 2.9:1 contrast against the page, like everything else in that accent.

- **Version History:** `Amend current entry:` add "Tasolistalla näkyy matka seuraavalle tasolle"

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **UI Interaction (`RankProgress`):** only the next rank shows the missing points, the number is right just below a limit, and nothing is shown at Täysi kenno.
- [x] **UI Interaction (`HintMatrixTable`):** a cell whose last word is found gets the dot, and a cell that never had words does not. Before the lengths are opened no cell has it.
- [x] **Unit (`multi-color-contrast.test.ts`):** the letters on the new hexagon color, and the matrix dot against the page.

### Visual & Mechanical Gate

- [x] **The six other palettes:** repeat the before and after comparison of Spec 92 against commit `950f047`. The only differences are the changes marked "every palette", and none of them has a green dot.
- [x] **Visual Inspection (`pnpm run screenshot all`):** `moni` in light and dark at 390px & 1280px, compared with the mockup, and the game, matrix, archive and statistics at 320px.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
