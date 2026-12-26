# Spec 80: Scannable Rules & Shared Collapsible

Status: shipped
Branch: spec/80-scannable-rules-and-shared-collapsible (delivered in the shared batch PR from `batch/docs-and-dictionary-links`)
Execution: sequential
Depends on: Spec 79

## 1. Objective

Make any single thing in `RulesModal` quick to find with icons, colour and font weight, and keep the per-device install steps folded until one is chosen. Requested directly by the curator on 2026-12-26.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - **Rules stay the same:** Scoring values, keys, hint descriptions, the compound word example and the Kotus wordlist link stay documented.
  - **Text colour:** Follows `PROJECT_MAP.md` §8. Accent colour is for icons, icon tiles and badge backgrounds, not body text.
  - **Themes:** Only `var(--color-*)` tokens, so every palette works in light and dark.
  - **Settings collapsibles stay independent:** Opening licenses does not close privacy.
- **Explicit Non-Goals:**
  - Platform detection or an in-app install button.
  - Rewriting the privacy or license texts.

## 3. Contract & Architecture

- **Frontend Slice (`@sanakenno/web`):**
  - `Collapsible.tsx`: Bordered row with icon, title and chevron on native `<details>`. An optional `group` makes collapsibles exclusive through the `name` attribute, with a click fallback for browsers that lack it. The open row has an accent border and chevron.
  - `PrivacySection.tsx` and the licenses in `SettingsModal.tsx` use `Collapsible`. The version history, erez.ac and GitHub rows match its title size and weight.
  - `RulesModal.tsx`: Section headings have an accent icon tile, rules and hints are icon rows with a bold key term, and points are badges. iPhone and iPad, Android, and computer instructions are three `Collapsible`s in one group, all closed at first, with numbered steps for phones.
  - `tokens.css`: A short reveal animation for opened content, disabled for `prefers-reduced-motion`.
- **Version History (`packages/shared/src/version-history.json`):** No new bullet. The current entry's `"Selkeämmät säännöt ja asennusohjeet Säännöt-valikkoon"` covers this.

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **UI Interaction (`tests/unit/GameplayInputAndA11y.test.tsx`):** Opening one device closes the other, the open one can be closed, and the settings collapsibles stay open independently.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot rules settings`):** Affected views inspected at 390px in light and dark, and at 1280px in dark, including an opened device (`view-rules-device`).
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%.
