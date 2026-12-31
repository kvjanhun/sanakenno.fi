# Spec 114: Left-Handed Game Controls

Status: shipped
Branch: spec/114-left-handed-controls
Execution: isolated

## 1. Objective

A choice between a right-handed and a left-handed version of the game controls, which works in every layout and only changes which side each key is on.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - The right-handed version is what every layout shows today. It stays the default and does not change.
  - The keys work the same way in both versions, and physical keyboard play does not change.
- **Explicit Non-Goals:** a different hand for each layout, new layouts, and moving anything outside the game keys. The share key that "Sanan vieressä" has above the found words stays beside "Kaikki".

## 3. Contract & Architecture

- **Shared Schemas / Logic (`@sanakenno/shared`):** `leftHanded`, a boolean `DisplayChoice` in `preferences.display`, merged like the other display settings. No migration: preferences are stored as JSON.
- **Frontend Slice (`@sanakenno/web`):**
  - `SettingsModal`: "Vasenkätinen" and "Oikeakätinen" side by side under the three layouts of "Pelipainikkeet". The drawings of the layouts are mirrored with the choice.
  - Each layout is a full mirror image, and focus moves in the order of the screen where the keys are in one row.
    - **Kennon alla:** "OK", "Jaa", "Sekoita", "Poista".
    - **Kennon vieressä:** "Poista", "Sekoita" and "OK" on the left, "Palauta viimeisin sana" and "Jaa" on the right. On narrow phones the comb moves right instead of left.
    - **Sanan vieressä:** "OK", the field with "Poista" at its left end, "Sekoita".
- **Version History:** `Player-facing (Finnish bullets):`
  - Pelipainikkeet myös vasenkätisille

## 4. Acceptance Criteria & Verification

- [x] **Unit / Domain:** the hand merges on its own by the time it was chosen.
- [x] **Integration:** the hand reaches the other devices of the player, and so does going back to the default.
- [x] **UI Interaction:** every layout is mirrored, the keys still work, and the choice survives a reload.
- [x] **Visual Inspection:** all three layouts for both hands at 360px, 390px & 1280px, and the settings in both themes.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
