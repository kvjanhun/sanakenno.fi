# Spec 87: Multi-Color Palette

Status: approved
Branch: spec/86-91-queue
Execution: sequential
Depends on: Spec 86

## 1. Objective

Add "Monivärinen" as a seventh palette: neutral surfaces, an orange center letter, and blue for what the player presses. The six current palettes stay as they are.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - The center cell is never yellow.
  - Text has at least 4.5:1 contrast. Bars and other marks have at least 3:1. The white center letter on orange is 3.3:1, which passes only as large bold text, so `--color-on-center` is not used for anything smaller.
  - Preferences sync by last write, as today.
- **Explicit Non-Goals:** making it the default (Spec 91), color icons (Spec 88), rank colors (Spec 89). Until Spec 89 the rank bar is orange.

## 3. Contract & Architecture

- **Shared Schemas / Logic:** add `'moni'` to `THEME_IDS`. `PlayerPreferencesSchema` accepts it through the same list. No database migration, since preferences are stored as JSON.
- **`tokens.css`:** a `[data-palette='moni']` block for light and dark (media query and attribute) with these values. Roles that are not listed follow the nearest listed one.

| Role | Light | Dark |
| ---- | ----- | ---- |
| `--color-accent` (admin), `--color-action`, `--color-meter` | `#1f5ae0` | `#2b69ea` |
| `--color-on-action` | `#ffffff` | `#ffffff` |
| `--color-link` | `#1f5ae0` | `#5fb0ff` |
| `--color-center`, `--color-progress` | `#e8650c` | `#e8650c` |
| `--color-on-center` | `#ffffff` | `#ffffff` |
| `--color-center-tile` (small letter, white, 4.6:1) | `#c65000` | `#c65000` |
| `--color-game` | `#b84a00` | `#ff9147` |
| `--color-hint` | `#4a5975` | `#b9bec7` |
| `--color-bg-secondary`, `--color-panel-header`, `--color-rank-button` | `#f3f4f7` | `#262626` |
| `--color-panel` | `--color-bg-primary` | `--color-bg-primary` |
| `--color-panel-border`, `--color-rank-button-border` | `--color-border` | `--color-border` |
| `--color-on-rank-button`, `--color-rank-current` | `--color-text-primary` | `--color-text-primary` |
| `--color-selected` | 12% action on `--color-bg-primary` | same |
| `--color-on-selected` | `--color-text-primary` | same |

- **Frontend Slice:**
  - `PALETTE_LABELS.moni = 'Monivärinen'`.
  - In `SettingsModal`, `moni` is a full-width button below the six swatches, with its name and four small color dots. It belongs to the same radio group. `ThemeSelector` gets the same button.
  - An unknown palette from the server leaves the current palette in place instead of switching to the default, so future palettes do not repeat the problem below.
- **Known limit until Spec 91:** a device still running the cached old version does not know `moni`, shows Hehku until it updates, and can save Hehku for the player's other devices. Spec 91 closes this before anything reaches players.
- **Version History:** `Skip (bullets are in Spec 91)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [ ] **Unit:** contrast of the text and mark pairs above, computed from the values in `tokens.css`, in light and dark. The values will change on staging, and this keeps them readable.
- [ ] **Integration (`tests/integration/player-sync.test.ts`):** `moni` saved on one device comes back on another.
- [ ] **UI Interaction:** choosing "Monivärinen" in settings applies and stores it, and choosing Meri afterwards leaves no `moni` colors. An unknown palette from the server changes nothing.

### Visual & Mechanical Gate

- [ ] **Screenshot tooling:** `pnpm run screenshot` can capture a given palette. Today it always clears `data-palette`.
- [ ] **Visual Inspection (`pnpm run screenshot settings stats clues`):** `moni` at 390px & 1280px in light and dark, compared with the approved mockup.
- [ ] **Curator on staging:** the blue and orange in dark mode, on a real phone.
- [ ] **Mechanical Gate:** `pnpm run check:agent` passes 100%
