# Spec 111: Color from the Time Left and the Theme Lock

Status: shipped
Branch: spec/pikakenno-colors
Execution: sequential
Depends on: Spec 108

## 1. Objective

In Pikakenno the automatic color follows the time left, from green through yellow to red. Choosing a color becomes a supporter feature in both games behind a lock of its own, which stays off until buying works.

## 2. Invariants & Non-Goals

- `moni` stays the palette id and the default. It means the rank's color in Sanakenno and the time's color in Pikakenno, so its label is `"Pelin mukaan"`. A chosen color replaces both.
- Green at 60 seconds or more, yellow at 30 and red at 0, with a new color for every second between. Added time moves the color back.
- Text and the letters on colored keys keep at least 4.5:1 contrast at every second in both themes.
- Without the lock nothing changes for anyone. With it, a player who is not a supporter sees `moni` and no color choices. Light and dark mode, the key layout and the icon style stay free.
- The lock never changes the stored or synced choice, so buying brings the color back, also one that another device picked in the meantime.
- **Out of scope:** buying, the offer to buy in the settings, and the clock and the bar that empties.

## 3. Contract & Architecture

- **Shared Schemas / Logic (`@sanakenno/shared`):** `themes_locked` in `SupporterStatusResponseSchema`.
- **Hono RPC Routes (`@sanakenno/server`):** `GET /api/supporter` also returns `themes_locked`, which is true only with `THEME_LOCK=true` and without supporter access.
- **Frontend Slice (`@sanakenno/web`):** `useTimeColor(secondsLeft)` in `theme/time-color.ts` sets `data-time-color` and two shares on `<html>`, and `rank-colors.css` mixes the `--color-now-*` tokens from them. `QuickGameView` calls it with `remainingSeconds`. `usePaletteStore` has `locked`, kept in `sanakenno_themes_locked` for playing offline.
- **Version History (`packages/shared/src/version-history.json`):** `Skip (Pikakenno is not in production, and the lock is off)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **Integration (`tests/integration/bonus-words.test.ts`):** the lock is off by default, on with its switch, and never on for a supporter.
- [x] **UI Interaction (`tests/unit/theme-lock-time-color.test.tsx`):** the lock hides the choices and shows the automatic color, also offline; unlocking brings back the choice, and one synced while locked; the time color follows the clock both ways and gives way to the rank after it.
- [x] **UI Interaction (`tests/unit/quick-game.test.tsx`):** Pikakenno is green before the start, follows its clock, stays red after the time is up, and gives the color up when it closes.
- [x] **Unit (`tests/unit/multi-color-contrast.test.ts`):** contrast at every second in both themes, the three fixed colors, and that an own color replaces them.

### Visual & Mechanical Gate

- [x] **Visual Inspection:** Pikakenno at 60, 45, 30, 15 and 2 seconds in both themes, and the settings open and locked, at 390px and 1280px.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
