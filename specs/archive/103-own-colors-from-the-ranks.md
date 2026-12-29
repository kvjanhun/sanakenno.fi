# Spec 103: Own Colors from the Ranks

Status: shipped
Branch: loop/2026-12-29-rank-colors-bugs-ux
Execution: sequential
Depends on: Spec 102

## 1. Objective

The colors under "Oma väri" are the colors of the eight ranks, and "Hiili" for high contrast. Requested by the curator on 2026-12-29.

## 2. Invariants & Non-Goals

- **Saved colors keep working.** The ids `aamu`, `yo`, `meri`, `metsa` and `hehku` stay and take the color of the nearest rank. Nobody's stored or synced value is rewritten.
- `mono` ("Hiili") is no rank's color, but it stays for players who like its high contrast.
- **Preserved Invariants:** #11 (`moni` as the default, the mark on `hehku`, `mergePalette`) and #12 do not change.
- **Explicit Non-Goals:** the look of "Tason mukaan", the colors of the ranks, and a database migration (`players.preferences` is JSON).

## 3. Contract & Architecture

- **Shared (`@sanakenno/shared`):** `THEME_IDS` gets `ruusu`, `puolukka` and `kanerva`. An app version that does not know an id drops it, as before.
- **Frontend Slice (`@sanakenno/web`):**

  | Rank         | Palette    | Name for screen readers |
  | ------------ | ---------- | ----------------------- |
  | Etsi sanoja! | `aamu`     | Keltainen               |
  | Hyvä alku    | `yo`       | Sininen                 |
  | Nyt mennään! | `meri`     | Turkoosi                |
  | Onnistuja    | `metsa`    | Vihreä                  |
  | Sanavalmis   | `ruusu`    | Pinkki                  |
  | Sanataituri  | `puolukka` | Punainen                |
  | Ällistyttävä | `hehku`    | Oranssi                 |
  | Täysi kenno  | `kanerva`  | Violetti                |

  - Each palette points at the `fill`, `button` and `text` tones of its rank in `rank-colors.css`, so no color is written twice.
  - The swatches are on one row, in the order of the ranks, with "Hiili" last.
- **Version History:** `Skip` (the curator writes the notes)

## 4. Acceptance Criteria & Verification

- [x] **Unit:** the centers of the own colors are the centers of the ranks in "Tason mukaan", in light and dark, and each swatch matches its center.
- [x] **Unit:** text in every own color has at least 4.5:1 contrast, and marks 3:1, except the honey yellow as before.
- [x] **UI Interaction:** "Oma väri" shows nine swatches, and picking one changes the palette.
- [x] **Integration:** a new color syncs to a linked device.
- [x] **Visual Inspection:** the game, settings and hints in own colors at 390px & 1280px.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
