# Spec 128: Horizontal Mode for Phones

Status: shipped
Branch: spec/123-phone-landscape
Execution: isolated
Depends on: the release of Specs 105–127

## 1. Objective

Sanakenno and Pikakenno can be played with the phone on its side in the installed app, and turning the phone never breaks the game.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - The upright layout, the browser and the desktop look and work as they do today.
  - The three layouts of the keys and the left-handed version (Specs 100 and 114) work in both directions.
  - The typed word, the open hints, the found words and Pikakenno's clock survive a turn.
- **Explicit Non-Goals:** the two-column board in a browser tab, on a tablet or on a computer, a desktop redesign, a setting for the layout, and locking the direction of the screen.

## 3. Contract & Architecture

- **Frontend Slice (`@sanakenno/web`):**
  - `usePhoneLandscape`: the installed app, on its side, at most 500px high and at least 560px wide, with a touch screen.
  - `PlayAreaLayout` draws the whole board for both games. On its side it has two columns. One has the points or the clock, the typed word and its message, and below them the hints and found words, which scroll. The other has the honeycomb and the keys, on the right, or on the left for the left hand. With "Sanan vieressä" the keys stay beside the word, and Pikakenno has its keys in the honeycomb (Spec 124). Pikakenno's space for notifications (Spec 127) is between the message and the found words.
  - The board stays clear of the notch, the rounded corners and the home indicator. The honeycomb shrinks when the screen is too low for it and the row of keys.
  - The modals use the width of the screen, and `SideBySide` puts their content and Pikakenno's result in two columns from 640px. Upright they are as before.
  - `GameSurface` is the scrolling area that both games had as copies.
  - `useRotationReset`: in the installed app iOS can leave the page scrolled by the height of the status bar after a turn. It then draws the page in its place but takes taps beside it, and since the game blocks dragging, the player cannot scroll it back. The hook returns the page and the game area to the top when the phone turns, and once more when the turn has ended. It waits while the player types in a field. It works in the browser too.
- **Version History (`packages/shared/src/version-history.json`):** the curator adds the entry with the date of the release. Suggested bullet: "Vaakatila puhelimelle asennetussa sovelluksessa"

## 4. Acceptance Criteria & Verification

- [x] **UI Interaction:** the word and the open hint tab survive turning the phone and turning it back, and the letters still work. The columns follow the chosen hand. A page that has moved returns to its place at once and after the turn, but not while the player types.
- [x] **Visual Inspection:** both games on the side from 568×320 to 932×371 with the notch and home indicator emulated, all three layouts of the keys, both hands and both themes. Upright and desktop views are compared with the earlier ones.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
- [ ] **On an iPhone (curator):** the emulator cannot show the iOS fault, so turning the installed app is checked on a real phone.
