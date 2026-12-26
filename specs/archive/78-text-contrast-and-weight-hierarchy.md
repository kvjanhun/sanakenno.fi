# Spec 78: Text Contrast & Weight-Based Hierarchy

Status: shipped
Branch: spec/78-text-contrast-and-weight-hierarchy (delivered in the shared batch PR from `batch/docs-and-dictionary-links`)
Execution: sequential
Depends on: Spec 77

## 1. Objective

Replace grey on active text throughout the game with primary text colour and font weight, so that grey only marks inactive or completed things.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - **Grey still means inactive:** Unselected tabs, words the player missed, completed hint rows, locked tiers and matrix columns, ranks never reached, days without a puzzle and `"Ei pelattu"` stay grey.
  - **Layout is stable:** The hint deck keeps its fixed height and no view gains wrapped or truncated text at 390px.
  - **Tokens only:** Colours come from `var(--color-*)`; accent, tier and status colours do not change.
- **Explicit Non-Goals:**
  - `RulesModal` and the `"Pelaa sovelluksena"` box in `SettingsModal`, which spec 79 owns.
  - The `#/admin` layouts, which only inherit the token change.
  - Accent palette contrast, copy changes, and font size changes.

## 3. Contract & Architecture

- **Tokens (`packages/web/src/styles/tokens.css`):** `--color-text-tertiary` becomes `#6b6b6b` (light) and `#959595` (dark), at least 4.5:1 on the primary and secondary backgrounds.
- **Frontend (`@sanakenno/web`):**
  - Readable text in `gameplay/`, `modals/` and `player-sync/` moves from `--color-text-secondary` / `--color-text-tertiary` to `--color-text-primary`; titles and values carry the hierarchy with bold or semibold weight.
  - Decorative trailing icons in `SettingsModal` and `PrivacySection` use `--color-text-secondary`.
  - `HintParts.tsx`: `ClueLabel` takes `title` and `description`, rendered as a bold title and a regular explanation without the `"·"` separator.
  - `StatsModal.tsx`: Rank names with no results are grey; ranks with results are primary.
- **Version History (`packages/shared/src/version-history.json`):** Player-facing (Finnish bullets):
  - `"Selkeämmät tekstit ja paremmat kontrastit"`

## 4. Acceptance Criteria & Verification

No new tests: the slice changes styling and static markup only, which is verified visually.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot all`):** Game views inspected at 390px in light and dark, and at 1280px in dark.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%.
- [x] **Docs:** Add the text hierarchy invariant to `PROJECT_MAP.md`.
