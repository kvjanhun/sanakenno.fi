# Spec 86: Semantic Color Roles

Status: shipped
Branch: spec/86-91-queue
Execution: sequential

## 1. Objective

Replace the single accent color in the web app with named color roles, so that a later palette can give each role its own color. Every existing palette looks exactly the same afterwards.

This is the first of six specs (86–91) for the multi-color theme:

| Spec | Adds | Visible on staging |
| ---- | ---- | ------------------ |
| 86 | Color roles | Nothing changes |
| 87 | Palette `moni` ("Monivärinen") as an extra choice | New choice in settings |
| 88 | Fluent Emoji icons on the main screens | Color icons |
| 89 | A color for each rank | Progress bar, rank list, statistics |
| 90 | The remaining screens | Rules, archive, sync, announcements |
| 91 | `moni` as the default | What a new player sees |

**How the set is built:** all six share the branch `spec/86-91-queue` and one draft PR against `main`, because only PRs against `main` get a staging preview. Each spec is one commit, and follow-up commits from staging feedback go on the same branch. This overrides the no-pause rule of the sequential queue: after 87, 88, 89 and 90 the run stops until the curator has looked at staging. Merge `main` into the branch before each new spec. Nothing reaches players until the PR is merged.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - The six current palettes (`hehku`, `meri`, `metsa`, `yo`, `aamu`, `mono`) render identically in light and dark.
  - Components use tokens only, never hex colors.
- **Explicit Non-Goals:** the new palette, new icons and rank colors. Changing `@sanakenno/admin`, which keeps using `--color-accent`.

## 3. Contract & Architecture

- **`packages/web/src/styles/tokens.css`:** define the roles once on `:root`, each as an alias of the value used today (`--color-accent`, `--color-on-accent`, `--color-accent-faded` or the current `color-mix`).

| Token | Used for |
| ----- | -------- |
| `--color-action`, `--color-on-action`, `--color-action-border` | OK key, main buttons, message toast, checkboxes, selected archive day |
| `--color-link` | Clickable text, highlighted numbers, open/close arrows, focus outlines |
| `--color-center`, `--color-on-center` | Center cell |
| `--color-center-tile`, `--color-on-center-tile` | Small tile of the center letter in the archive |
| `--color-game` | Center letter in the typed word, word cursor, dot and puzzle number in the header, streak number |
| `--color-progress`, `--color-on-progress` | Rank bar fill and its notches |
| `--color-meter` | Bars in statistics and achievements |
| `--color-rank-button`, `--color-on-rank-button`, `--color-rank-button-border` | Rank button |
| `--color-rank-current` | Current row in the rank list |
| `--color-milestone` | Reached "ilman apuja" marker |
| `--color-celebration` | Border and glow of the celebration card |
| `--color-hint` | Matrix labels, hint level dots |
| `--color-selected`, `--color-on-selected`, `--color-selected-border` | Selected light/dark/automatic button |
| `--color-panel`, `--color-panel-header`, `--color-panel-border` | Tinted cards and card headers in statistics and achievements |
| `--color-badge`, `--color-badge-soft`, `--color-on-badge` | Tinted pills and icon backgrounds |
| `--color-heading` | Section headings in the accent color |
| `--color-icon` | Single-color icons in front of rows and headings |

- **Frontend Slice (`@sanakenno/web`):** move every `--color-accent*` and `--color-on-accent` use in `packages/web/src` (about 230, in `features/gameplay`, `features/modals`, `features/player-sync`, `features/theme` and the keyframes in `tokens.css`) to its role. If a use fits no role, add a role instead of falling back to the accent.
- **Architecture rule:** `tests/architecture.test.ts` rejects `--color-accent` and `--color-on-accent` in `packages/web/src/**/*.tsx`.
- **Version History:** `Skip (refactor)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **Architecture:** the new rule fails on a component that uses `--color-accent`, and the existing "every token is defined" check covers the roles.

### Visual & Mechanical Gate

- [x] **Identical pixels:** with a throwaway script, capture the game, hints, open rank list, settings, statistics, achievements, archive, rules and sync views before and after, in all six palettes, light and dark. Fix the clock and data. Any differing pixel is a bug.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
