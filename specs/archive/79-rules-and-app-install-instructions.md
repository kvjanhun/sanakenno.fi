# Spec 79: Clearer Rules & App Install Instructions

Status: shipped
Branch: spec/79-rules-and-app-install-instructions (delivered in the shared batch PR from `batch/docs-and-dictionary-links`)
Execution: sequential
Depends on: Spec 78

## 1. Objective

Make `RulesModal` quicker to read, and make it the home of the `"Pelaa sovelluksena"` app install instructions. Requested directly by the curator on 2026-12-26.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - **Rules stay the same:** Only wording and layout change. Every existing rule, scoring value, key and the Kotus wordlist link stays documented.
  - **Active text is not grey:** Body text uses `--color-text-primary`. Hierarchy comes from font weight.
- **Explicit Non-Goals:**
  - An in-app install button (`beforeinstallprompt`) or platform detection.
  - Changes to other `SettingsModal` sections.

## 3. Contract & Architecture

- **Frontend Slice (`@sanakenno/web`):**
  - `RulesModal.tsx`: Remove the introductory `"Tavoitteenasi on löytää…"` sentence. Cards in order: `"Mikä sana kelpaa?"` (including compound words), `"Pisteet"`, `"Avut"`, `"Pelaa sovelluksena"`, `"Pelaa näppäimistöllä"`. Each card is a labelled region with a real heading.
  - `"Pelaa sovelluksena"`: Separate steps for iPhone and iPad, Android, and computers, then the offline and sync notes.
  - `SettingsModal.tsx`: Remove the `"Pelaa sovelluksena"` section.
- **Version History (`packages/shared/src/version-history.json`):** Player-facing (Finnish bullets):
  - `"Selkeämmät säännöt ja asennusohjeet Säännöt-valikkoon"`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **UI Interaction (`tests/unit/GameplayInputAndA11y.test.tsx`, `tests/unit/modals-theme-rollover.test.tsx`):** Install and offline instructions are in `RulesModal` and not in `SettingsModal`; keyboard keys, hint explanations and the compound word example are still present.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot rules settings`):** Affected views inspected at 390px in light and dark, and at 1280px in dark.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%.
