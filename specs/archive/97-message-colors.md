# Spec 97: Message Colors

Status: shipped
Branch: spec/86-91-queue
Execution: sequential
Depends on: Spec 96

## 1. Objective

In every palette the color of a message tells what happened: orange for a pangram, yellow for a word that is not in the dictionary or was already found, and red for a word that breaks the rules. The curator asked for these colors.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - The message texts do not change, so color is never the only sign.
  - What counts as a failed guess, and when hints are offered, do not change.
  - In the six other palettes only the messages and the highlight of an already found word change. Their pangram pills and lists keep the palette's own colors.
- **Changes to earlier specs:** pangrams move from gold to orange everywhere in `moni`, and the neutral message of Spec 94 for a rejected word goes away.
- **Explicit Non-Goals:** new messages, sounds or vibration.

## 3. Contract & Architecture

- **Message types:** `MessageType` gets `notice` beside `error`.

| Message | Type | Color |
| ------- | ---- | ----- |
| "+17" | `ok` | Green, as now |
| "Pangrammi!" | `special` | Orange |
| "Ei sanakirjassa" | `notice` | Yellow |
| "Löysit jo tämän!" (both places that send it) | `notice` | Yellow |
| "Liian lyhyt!" | `error` | Red |
| "Kirjain 'N' puuttuu!" | `error` | Red |
| "Käytä vain annettuja kirjaimia!" | `error` | Red |

- **`tokens.css`:** the message and highlight colors are the same in every palette, so they are defined once for light and once for dark on `:root`, and not in `moni`. Drop the rule that styles the `ok` message differently outside `moni`. Only the pangram roles are set in `moni`.

| Role | Palettes | Light | Dark |
| ---- | -------- | ----- | ---- |
| `--color-message-ok`, `--color-on-message-ok` | Every | `#dcf3e2`, `#1b7a3a` | `#1d3a28`, `#63d488` |
| `--color-message-special`, `--color-on-message-special` | Every | `#ffd6b0`, `#8a3800` | `#5a3512`, `#ffb575` |
| `--color-found-pangram`, `--color-on-found-pangram` | `moni` | `#ffd6b0`, `#8a3800` | `#5a3512`, `#ffb575` |
| `--color-message-notice`, `--color-on-message-notice` (new) | Every | `#ffedb8`, `#7a5300` | `#453815`, `#ffd766` |
| `--color-message-error`, `--color-on-message-error` | Every | `#fde2e2`, `#b91c1c` | `#4a2327`, `#ff9d9d` |
| `--color-refound`, `--color-on-refound` (new) | Every | `#ffd54a`, `#1a1a1a` | same |

- **Pangrams:** in `moni` the found word's pill, `PuzzleWordsModal` and the points in Peliohjeet already use the pangram roles and follow them. In the open list of found words a pangram has the text color `--color-on-found-pangram` in `moni`.
- **The already found word:**
  - It is highlighted with the `--color-refound` colors, in the row of recent words and in the open list. In the list the background follows the word, not the whole column, and moves nothing.
  - The highlight lasts as long as the message, 2 seconds instead of 1.2.
  - In the row, the word scrolls into view if it is outside it, without moving the page.
- **`PROJECT_MAP.md`:** update the table of color jobs: orange is the center letter and pangrams, yellow is a notice about a word, and red also covers words that break the rules.
- **Version History:** `Amend current entry:` add "Viestien värit kertovat, miksi sana ei kelvannut"

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **UI Interaction (`gameplay-guidance.test.tsx`):** submitting each kind of rejected word gives the type in the table above, including a word found meanwhile in another tab.
- [x] **UI Interaction (`FoundWords`):** submitting a found word highlights it in the row and in the open list, and the highlight ends with the message.
- [x] **Unit (`multi-color-contrast.test.ts`):** the text and background pairs above, in light and dark.

### Visual & Mechanical Gate

- [x] **Visual Inspection:** all seven messages, a highlighted word outside the visible part of the row, and the pangram colors in every view that uses them, in light and dark at 390px & 1280px. Orange and red are easy to tell apart. The messages and the highlight also in the six other palettes, in light and dark.
- [x] **The six other palettes:** compared with the last commit of Spec 96, only the messages and the highlighted word differ.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%

## 5. Added While Building

- The tests of the rejected words, the highlight and the scrolling row are in a new file, `tests/unit/word-messages.test.tsx`, because `gameplay-guidance.test.tsx` is close to the length limit.
- The row stays where it scrolled to when the highlight ends. The next found word scrolls it back to the start, as before.
- The yellow bolt beside a pangram in `PuzzleWordsModal` and Peliohjeet was yellow in the library's own colors. It is recolored to the orange of the center letter (`#e8650c`) in the asset itself, so it is orange in statistics and achievements too.
- The row of recent words fades with a mask, and Chrome draws that row with differences of up to 2 of 255 color steps even between two captures of the same version. The comparison of the six other palettes ignores differences of up to 3.
