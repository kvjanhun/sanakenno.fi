# Spec 91: Multi-Color as the Default Theme

Status: draft
Branch: spec/86-91-queue
Execution: sequential
Depends on: Spec 90

## 1. Objective

New players start with `moni`, and so do current players who are on the old default. It is the last commit of the set, so it can be left out or reverted alone and the theme stays available as a choice.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - A player who uses Meri, Metsä, Yö, Aamu or Hiili keeps it on every device.
  - Choosing Hehku after the change sticks, on this device and on the player's other updated devices.
  - The light, dark or automatic choice does not change.
- **Explicit Non-Goals:** announcing the change inside the game beyond the version history.

## 3. Contract & Architecture

- **The problem:** Hehku is the current default, and the app also syncs it for players who never chose a color, for example when they only switch to dark mode. A stored `hehku` therefore does not tell whether the player chose it.
- **The rule:** a stored `hehku` counts as "not chosen" unless it is marked as chosen. This moves the few players who picked Hehku on purpose too, and they can pick it again.
- **Shared Schemas / Logic:** `DEFAULT_THEME_ID = 'moni'`. `PlayerPreferences` and its schema get an optional `themeChosen: true`. A pure function `resolveThemeId(themeId, themeChosen)` in `@sanakenno/shared` returns the default for a missing palette and for an unmarked `hehku`, and otherwise the palette itself.
- **Frontend Slice:** choosing a palette also stores `sanakenno_theme_chosen` and syncs it. Stored and synced palettes both go through `resolveThemeId`. A server value without the mark clears the local mark.
- **Old cached versions:** a device that fell back to Hehku because it did not know `moni` (Spec 87) has no mark, so it shows `moni` once it updates. An old version that saves preferences drops the mark, so a deliberate Hehku can return to the default once. This is accepted.
- **`PROJECT_MAP.md`:** describe the color roles, the seventh palette, the default and the `themeChosen` rule.
- **Version History:** `Player-facing (Finnish bullets):`
  - "Uusi monivärinen oletusteema"
  - "Värilliset kuvakkeet"
  - "Jokaisella tasolla oma värinsä"

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [ ] **Unit / Domain:** `resolveThemeId` for a missing palette, unmarked and marked `hehku`, and each other palette.
- [ ] **Integration (real store against the real server):**
  - A player whose server preferences hold an unmarked `hehku` gets `moni`, and one with `meri` keeps it.
  - Hehku chosen after the change arrives as Hehku on a second device.
  - A save without `themeChosen`, as old versions send, is accepted.
- [ ] **UI Interaction:** first start with empty storage shows `moni`. Switching to dark mode does not mark a palette as chosen.

### Visual & Mechanical Gate

- [ ] **First paint:** reloading the production build shows no flash of the old colors, in light and dark.
- [ ] **Curator on staging:** open the preview in a private window as a new player.
- [ ] **Mechanical Gate:** `pnpm run check:agent` passes 100%
