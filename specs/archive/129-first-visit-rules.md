# Spec 129: Rules on the First Visit

Status: shipped
Branch: spec/123-phone-landscape
Execution: isolated
Depends on: Spec 128

## 1. Objective

A new player sees the rules of Sanakenno, and of Pikakenno, once in one picture before the first game. The curator chose this from three ideas (one picture, a short tour, a practice round).

## 2. Invariants & Non-Goals

- **Preserved Invariants:** `RulesModal` and `QuickRulesModal` stay the full rules. Pikakenno's clock runs only during a try.
- **Explicit Non-Goals:** animation, several pages, a setting to show the rules again, and syncing whether they were seen.

## 3. Contract & Architecture

- **Frontend Slice (`features/welcome/`):**
  - `WelcomeModal`: the word KENNO numbered in a honeycomb, four short rules with a picture each, a button that starts playing and "Kaikki ohjeet", which opens the full rules. It fills an upright phone, and is a card in two columns from 640px. The buttons stay in sight on an upright phone, however low.
  - `useWelcome` opens it when the board, or Pikakenno's start view, is ready. In Sanakenno it gives way to connecting a device.
  - Sanakenno's is for a player with no found words, hints, revealed answers, statistics or account on the device. Pikakenno's is for everyone who has not begun a try, also those who know Sanakenno.
  - Closing it in any way stores the Helsinki date in `sanakenno_welcome_seen_<game>`, on the device only. In Pikakenno "Aloita" also starts the clock, and closing it another way does not.
  - `QuickGameTip` waits behind it and until the next Helsinki day.
- **Version History (`packages/shared/src/version-history.json`):** the curator adds the entry with the date of the release. Suggested bullet: "Säännöt lyhyesti uusille pelaajille"

## 4. Acceptance Criteria & Verification

- [x] **UI Interaction (`tests/unit/welcome.test.tsx`):** each game shows its own once, and not to a player who knows the game. The board takes no letters meanwhile. Only "Aloita" starts the clock. The tip comes the next day.
- [x] **Visual Inspection:** both games at 390×844 in both themes, 375×667, 1280×800, 852×393 and 667×375.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
