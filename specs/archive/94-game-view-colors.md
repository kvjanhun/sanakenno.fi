# Spec 94: Colors in the Game View

Status: shipped
Branch: spec/86-91-queue
Execution: sequential
Depends on: Spec 93

## 1. Objective

In the `moni` palette the game view follows the color jobs of Spec 92: green when a word is found, gold for pangrams, violet for hints and the rank color in the rank button.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - Which words are pangrams is shown only for found words, as today.
  - The hint matrix shows the same numbers as today. Its shading tells nothing that the number does not.
  - The height of the hint area and the rows of the matrix do not change.
- **Rejected on purpose:** a red message for a word that is not accepted (too scolding), a rank button filled with the rank color (muddy in dark mode), and colored delete and shuffle keys (too busy).
- **Explicit Non-Goals:** texts, what each hint level shows, and the hint limits.

## 3. Contract & Architecture

- **`tokens.css`, new roles:** as in Spec 92, `:root` has today's value.

| Role | Used for | Value on `:root` | Light | Dark |
| ---- | -------- | ---------------- | ----- | ---- |
| `--color-success` | Number of found words, check marks | `--color-link` | `#1b7a3a` | `#63d488` |
| `--color-done` | "Kaikki löydetty ✓" and finished matrix rows | `--color-text-tertiary` | `--color-success` | same |
| `--color-clue` | Hint level dots, counts in Vihjeet, arrow that shows more | `--color-hint` | `#6a45c9` | `#b39bff` |
| `--color-matrix-label` | First letters in the matrix | `--color-hint` | `--color-text-primary` | same |
| `--color-matrix-length` | Word lengths in the matrix | `--color-hint` | `--color-text-secondary` | same |
| `--color-puzzle-number` | Puzzle number in the header | `--color-game` | `--color-text-secondary` | same |
| `--color-found-pangram`, `--color-on-found-pangram` | Pill of a found pangram | `--color-bg-secondary`, `--color-text-primary` | `#ffedb8`, `#7a5300` | `#453815`, `#ffd766` |

- **`MessageBar`:** a background and a text role for each of the three message types, with today's colors on `:root`.

| Message | In `moni` |
| ------- | --------- |
| Points for a word | Green text on `#dcf3e2`, dark `#1d3a28` |
| Pangram | The colors of the found pangram pill |
| Word not accepted | Primary text on `--color-bg-secondary` |

- **Frontend Slice, only in `moni`:**
  - `RankProgress`: a 10px dot in the current rank's color inside the rank button. It changes together with the bar. In the open list the current row has a `--color-chip` background.
  - `HintMatrixTable`: each cell with words left has a violet background that gets stronger with the number: `--color-clue` mixed into `--color-bg-primary`, 10% (dark 16%) plus 6% per word, up to six words. The cell is 1.5px narrower on both sides so that neighbors do not touch.
  - `HintPanels`: the hint bubble shows the Fluent `light-bulb` at 30px without a colored square.
  - "Näytä pituudet kirjaimittain" is a filled blue button instead of an outlined one.
  - Added while building, because Spec 92 gives green to found and done and orange only to the center letter: "Kaikki 35 sanaa löydetty!" and the letter tile of the announcement "Kaikki K-alkuiset sanat löydetty!" are green, and so is a found pangram in Vihjeet.
  - The help button in the header shows the Fluent `open-book` (new file) instead of `red-question-mark`, which is deleted. Its name does not change.
- **Version History:** `Skip (the bullets of Spec 91 cover the whole theme)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **Unit (`multi-color-contrast.test.ts`):** every new text and background pair, and primary text on the strongest matrix shade, in light and dark.
- [x] **UI Interaction (`RankProgress`):** the dot in the rank button changes with the bar when a word crosses a rank limit.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot matrix clues`):** the three messages, found words with a pangram, the matrix with one to more than six words in a cell, Vihjeet and the hint bubble, in light and dark at 390px & 1280px. The matrix also at 320px.
- [x] **Identical pixels in the six other palettes**, as in Spec 92.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
