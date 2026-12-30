# Spec 124 — Keys in Pikakenno's Comb

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Let the curator try Pikakenno with its keys in the honeycomb, so that the comb has no empty space on its sides.

## 2. Invariants & Non-Goals

- Sanakenno, the settings and the five letter cells stay as they are.
- `"Pelipainikkeet"` changes Sanakenno only. Whether Pikakenno follows it, and how, is decided after the trial.

## 3. Contract & Architecture

- `CombKeys`: `"Poista"` left of the center and `"OK"` right of it, as large as a letter, and `"Sekoita"` smaller in the notch between `"Poista"` and the letter below it. `"Vasenkätinen"` mirrors them.
- `PlayAreaLayout` has the prop `keysInComb`, which only Pikakenno sets.
- The keys look different from the letters: all are a tone apart, and `"OK"` has an edge in the accent color.

## 4. Acceptance Criteria

1. Pikakenno has the three keys in the comb with every chosen layout, and no others.
2. The keys work as in the other layouts: on press, from the keyboard, and holding `"Poista"` clears the word.
3. The keys never cover a letter or each other, down to a screen 320 px wide.
