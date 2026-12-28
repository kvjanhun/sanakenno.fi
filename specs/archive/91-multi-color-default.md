# Spec 91: Multi-Color as the Default Theme

Status: shipped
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
- **The rule:** a stored `hehku` counts as "not chosen" unless it is marked as chosen. Everyone on Hehku moves once, also the few who picked it on purpose, and Hehku picked after that is marked and stays.
- **The move is never saved:** it happens each time the stored palette is read, and writes neither storage, a timestamp nor the server. A device that updates later therefore cannot overwrite a choice made on another device.
- **Shared Schemas / Logic (`@sanakenno/shared`):** `DEFAULT_THEME_ID = 'moni'`. `PlayerPreferences` and its schema get an optional `themeChosen: true`. Two pure functions:
  - `resolveThemeId(themeId, themeChosen)` returns the default for a missing palette and for an unmarked `hehku`, and otherwise the palette itself.
  - `mergePalette(stored, incoming)` keeps the stored palette and its mark when the incoming preferences have no palette, or when they have an unmarked `hehku` and the stored palette is `moni` or a marked `hehku`. Otherwise it takes the incoming one.
- **Addition after approval (found in the critic audit, confirmed by the curator on 2026-12-28):** the rules above order palettes by `updated_at`, which every preference save moves. A device that only switched to dark mode could therefore replace a Hehku picked just before on another device. `PlayerPreferences` gets an optional `themeChosenAt`, stored as `sanakenno_theme_chosen_at`, and `mergePalette` goes by it, with `updated_at` standing in for palettes saved without it. The same palette sent again without a time is not a new pick. A picked `moni` is synced like any other pick.
- **Kysely Queries (`player-sync.queries.ts`):** `upsertPlayerPreferences` uses `mergePalette`, so an old cached version, which knows neither `moni` nor the mark, cannot undo either.
- **Frontend Slice:**
  - Choosing a palette stores `sanakenno_theme_chosen` with it, and both are synced.
  - Preferences sent for another reason, such as switching to dark mode, leave out the palette while the player is on the default. Today they always carry it, and could replace a color chosen on another device.
  - Preferences from the server are applied with `mergePalette` and `resolveThemeId`.
- **`PROJECT_MAP.md`:** describe the default, the `themeChosen` rule and how palettes merge.
- **Version History:** `Player-facing (Finnish bullets):`
  - "Uusi monivärinen oletusteema"
  - "Värilliset kuvakkeet"
  - "Jokaisella tasolla oma värinsä"

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **Unit / Domain:** `resolveThemeId` and `mergePalette` for a missing palette, unmarked and marked `hehku`, `moni` and another palette, on both sides.
- [x] **Integration (two devices with the real store against the real server):**
  - A player whose server preferences hold an unmarked `hehku` gets `moni`, and one with `meri` keeps it. Neither start changes the saved preferences.
  - Device A moves to `moni` and picks Hehku again. Device B, still on the old Hehku, updates later and gets the chosen Hehku. This also holds when B switches to dark mode before its first sync, and after both devices restart.
  - An old version that saves an unmarked `hehku` leaves `moni` and a chosen Hehku in place.
  - Addition: a Hehku picked on one device survives a dark mode save from another updated device that has not seen it, and an old version's save over `moni` while the pick was offline.
- [x] **UI Interaction:** first start with empty storage shows `moni`. Switching to dark mode does not mark a palette as chosen.

### Visual & Mechanical Gate

- [x] **First paint:** reloading the production build shows no flash of the old colors, in light and dark.
- [ ] **Curator on staging:** open the preview in a private window as a new player.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
