# Spec 89: Rank Colors

Status: approved
Branch: spec/86-91-queue
Execution: sequential
Depends on: Spec 88

## 1. Objective

In the `moni` palette each rank has its own color. The whole progress bar takes the color of the current rank and changes when the player reaches the next one.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - Color is never the only sign of a rank: its name is always shown next to it.
  - Rank colors are used for bars and dots, never for text.
  - Rank limits and scoring do not change.
  - The other palettes keep one color for every rank.
- **Explicit Non-Goals:** coloring the rank button, which stays neutral. A bar with a separate color for each section. Achievement tier colors.

## 3. Contract & Architecture

- **`tokens.css`:** one token per rank, named by its limit in percent. They alias `--color-progress` by default and have these values in `moni`. All have at least 3:1 against the empty bar.

| Token | Rank | Light | Dark |
| ----- | ---- | ----- | ---- |
| `--color-rank-0` | Etsi sanoja! | `#6366f1` | `#7c80f5` |
| `--color-rank-2` | Hyvä alku | `#1f7ae0` | `#3d95f5` |
| `--color-rank-10` | Nyt mennään! | `#0d9488` | `#1fb5a5` |
| `--color-rank-20` | Onnistuja | `#2e8b3d` | `#3fae52` |
| `--color-rank-40` | Sanavalmis | `#b97a00` | `#e0a020` |
| `--color-rank-55` | Sanataituri | `#dd5a0c` | `#f0701f` |
| `--color-rank-70` | Ällistyttävä | `#d6337c` | `#ec5a9a` |
| `--color-rank-100` | Täysi kenno | `#8b3fd9` | `#a968f0` |

- **Frontend Slice:**
  - `features/theme/rank-colors.ts` returns the token for a rank name, using `RANKS` from `@sanakenno/shared`.
  - `RankProgress`: the bar fill uses the current rank's color. When the rank rises, the color fades over 300 ms together with the existing pulse of the rank button. There is no fade on load, when the puzzle changes, or with reduced motion.
  - Rank list: in `moni` each row starts with a dot in the rank's color, and the current row is bold in the normal text color.
  - `StatsModal`: each bar under "Saavutetut tasot" uses its rank's color.
- **Version History:** `Skip (bullets are in Spec 91)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [ ] **Unit:** every entry in `RANKS` has a token that is defined in `tokens.css`, so adding a rank without a color fails. The contrast test from Spec 87 covers the rank colors against the empty bar.
- [ ] **UI Interaction:** submitting the word that crosses a rank limit changes the bar's color, and a word that does not leaves it.

### Visual & Mechanical Gate

- [ ] **Visual Inspection (`pnpm run screenshot stats`):** the bar at all eight ranks, the open rank list and the statistics, in light and dark at 390px & 1280px.
- [ ] **Curator on staging:** reach two or three ranks by playing. Check that Sanavalmis and Sanataituri are easy to tell apart and that Sanavalmis is not too yellow in dark mode.
- [ ] **Mechanical Gate:** `pnpm run check:agent` passes 100%
