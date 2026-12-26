# Spec 81: Game Instructions Wording & Readable Keys

Status: shipped
Branch: spec/81-game-instructions-wording-and-readable-keys (delivered in the shared batch PR from `batch/docs-and-dictionary-links`)
Execution: sequential
Depends on: Spec 80

## 1. Objective

Rename the player-facing rules view to `"Peliohjeet"`, tighten its texts, use a real platform logo where its license allows it, and make the keyboard keys readable on every screen. Requested directly by the curator on 2026-12-26.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - The component keeps the name `RulesModal`. Rules, scoring values, keys and install steps stay the same.
  - Text colour follows `PROJECT_MAP.md` §8.
  - No hand-written inline SVG is added. Icons come from `lucide-react` or a static file.
- **Explicit Non-Goals:**
  - The Apple logo. Apple's trademark guidelines require a written license for it and also rule out images of a real apple.
  - Replacing the existing inline SVGs elsewhere in the game.

## 3. Contract & Architecture

- **Frontend Slice (`@sanakenno/web`):**
  - `RulesModal.tsx`: The title is `"Peliohjeet"`. Section titles are `"Pelin säännöt"`, `"Pisteytys"`, `"Avut"`, `"Asenna sovelluksena"` and `"Pelaa näppäimistöllä"`. The button that opens the view has the same name, `"Peliohjeet"`.
  - Keys show 20px `lucide-react` icons in 32px high keys, so they do not depend on the device's fonts. Each icon-only key has a screen reader name.
  - Android uses Google's official robot head (`src/assets/android-head.svg`, CC BY 3.0), changed to a single colour that follows the accent, bundled so it also shows offline, and attributed as modified in `licenses.ts` and `OPEN_SOURCE_LICENSES.md`. iPhone and iPad use a neutral device icon.
- **Version History (`packages/shared/src/version-history.json`):** Amend current entry: `"Selkeämmät peliohjeet ja asennusohjeet"` replaces `"Selkeämmät säännöt ja asennusohjeet Säännöt-valikkoon"`.

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **UI Interaction (`tests/unit/GameplayInputAndA11y.test.tsx`):** Every key has a readable name in the documented order, and install steps open one device at a time under `"Asenna sovelluksena"`.
- [x] **UI Interaction (`tests/unit/modals-theme-rollover.test.tsx`):** The dialog is named `"Peliohjeet"`.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot rules`):** Affected views inspected at 390px in light and dark, and at 1280px in dark.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%.
