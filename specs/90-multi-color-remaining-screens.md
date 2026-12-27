# Spec 90: Multi-Color Theme on the Remaining Screens

Status: approved
Branch: spec/86-91-queue
Execution: sequential
Depends on: Spec 89

## 1. Objective

Bring the screens that the mockups did not cover to the same look in the `moni` palette, so that no screen feels unfinished when it becomes the default.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - Install instructions show the symbols that the player sees in their own browser, so those stay as line icons.
  - The Android robot stays a single color, as its attribution says.
- **Explicit Non-Goals:** changing texts, layout or behavior. The admin views.

## 3. Contract & Architecture

Color comes from the roles in Spec 86. This spec adds icons and fixes what looks wrong. The icons below are proposals to be judged on staging.

| Screen | Change in `moni` |
| ------ | ---------------- |
| `RulesModal` | Section headings get color icons without a colored square: `scroll`, `trophy`, `light-bulb`, `mobile-phone`, `keyboard`. Row icons are line icons in `--color-hint`. The center-letter hexagon is orange. |
| `ArchiveModal` | Today, the selected day and buttons are blue. No new icons. |
| `SyncModal`, `ConnectBanner` | `broken-chain`, `mobile-phone` and `wastebasket` on the three device actions. |
| `PuzzleWordsModal` | `sparkles` for pangrams. |
| `AnnouncementBanner` | `star` for "ilman apuja" and the achievement's own icon for achievements. |
| `Celebration` | The glow uses the rank color of Ällistyttävä or Täysi kenno. |
| Hint nudge, `PrivacySection`, `VersionHistoryModal` | Roles only. |

- **Version History:** `Skip (bullets are in Spec 91)`

## 4. Acceptance Criteria & Verification

### Visual & Mechanical Gate

- [ ] **Visual Inspection (`pnpm run screenshot all`):** every captured view in `moni`, light and dark, at 390px & 1280px. Views that the tool does not capture are opened by hand and listed in the PR.
- [ ] **Curator on staging:** the icon proposals above.
- [ ] **Mechanical Gate:** `pnpm run check:agent` passes 100%
