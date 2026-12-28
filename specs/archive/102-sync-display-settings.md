# Spec 102: Sync the Display Settings

Status: shipped
Branch: spec/98-101-queue
Execution: sequential
Depends on: Spec 101

## 1. Objective

The key layout, color icons and rank colors in the bar follow the player to every linked device, like the color and the light or dark mode do. This replaces "saved only on the device" in specs 98 to 100.

## 2. Invariants & Non-Goals

- **Defaults for a player who has not chosen:** "Tason mukaan", "Automaattinen", color icons on, "Kennon alla". Rank colors in the bar stay off under "Oma väri".
- **Current choices are kept:**
  - A picked color and a picked light or dark mode do not change.
  - A color without the `themeChosen` mark still follows Invariant #11.
  - A setting already changed on a device is offered to the other devices.
  - A default is never sent as a choice.
- **Preserved Invariants:** `mergePalette`, the monotonic `hintNudgeDismissed`, and progress sync do not change.
- **Explicit Non-Goals:** a database migration (`players.preferences` is JSON), and syncing which color "Oma väri" brings back.

## 3. Contract & Architecture

- **Shared (`@sanakenno/shared`):**
  - `PlayerPreferences` gets an optional `display` with `controlLayout`, `colorIcons` and `rankBar`. Each is optional and holds `{ value, chosenAt }`. A value or time the schema does not know is dropped without failing the request.
  - `mergeDisplaySettings(stored, incoming)`: for each setting the latest `chosenAt` wins, `incoming` wins a tie, and a missing setting replaces nothing.
- **API / RPC Endpoints:** `GET /api/player/sync` and `POST /api/player/sync/preferences` carry `display`. The server merges it whichever `updated_at` is newer, so app versions without it never remove it.
- **Frontend Slice (`@sanakenno/web`):**
  - `useDisplaySettingsStore` stores a time with each choice and pushes it through `notifyPreferenceChanged`. It leaves `updated_at` alone, so changing the layout on one device never sends an old light or dark mode over a newer one.
  - A choice stored without a time counts as older than any with one.
  - `sync-local.ts` sends the choices, merges what the server has, and sends back what the server lacks. Choices made offline are sent at the next sync.
- **Version History:** `Skip (the notes of 2026.12.10 already name these settings)`

## 4. Acceptance Criteria & Verification

- [x] **Unit:** `mergeDisplaySettings` picks the latest choice for each setting on its own, and an unknown value is dropped.
- [x] **Integration (in-memory SQLite):** a save without `display` keeps the stored one, and a save with an older `updated_at` but a newer choice is stored.
- [x] **UI Interaction:** a layout from the server is shown without a push back, a local choice the server lacks is pushed, and nothing is pushed for defaults.
- [x] **UI Interaction:** a layout change does not alter the mode or color saved from another device.
- [x] **UI Interaction:** color icons are on for a player with one color who has not touched the switch, and stay off once switched off.
- [x] **Visual Inspection:** the game and settings with one color and color icons at 390px & 1280px, both themes.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
