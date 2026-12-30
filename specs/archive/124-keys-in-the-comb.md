# Spec 124 — Keys in Pikakenno's Comb

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Let the curator try Pikakenno with its keys in the honeycomb, so that the comb has no empty space on its sides.

## 2. Invariants & Non-Goals

- Sanakenno and the five letter cells stay as they are. `"Pelipainikkeet"` in the settings opened from Pikakenno has the hand and the two border switches, and in Sanakenno the layouts and the hand.
- The chosen layout changes Sanakenno only.

## 3. Contract & Architecture

- `CombKeys`: `"Poista"` left of the center and `"OK"` right of it, as large as a letter, and `"Sekoita"` smaller in the notch between `"Poista"` and the letter below it. `"Vasenkätinen"` mirrors them.
- `SettingsModal` has the prop `inQuickGame`.
- `PlayAreaLayout` has the prop `keysInComb`, which only Pikakenno sets.
- The keys are a tone apart from the letters. `"OK"` has a green border and `"Poista"` a red one, which do not follow the time or the palette. Each has a switch in the settings, on by default, and synced as `acceptBorder` and `deleteBorder` in `preferences.display`.

## 4. Acceptance Criteria

1. Pikakenno has the three keys in the comb with every chosen layout, and no others.
2. The keys work as in the other layouts: on press, from the keyboard, and holding `"Poista"` clears the word.
3. The keys never cover a letter or each other, down to a screen 320 px wide.
4. Each border can be turned off alone, and the choice reaches the player's other devices.
