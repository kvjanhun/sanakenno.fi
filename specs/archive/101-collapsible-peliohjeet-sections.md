# Spec 101: Collapsible Sections in Peliohjeet

Status: shipped
Branch: spec/98-101-queue
Execution: sequential
Depends on: Spec 100

## 1. Objective

"Avut", "Asenna sovelluksena" and "Pelaa näppäimistöllä" in `RulesModal` open and close, so the rules fit with less scrolling.

## 2. Invariants & Non-Goals

- **Preserved Invariants:** the texts do not change, except where Spec 100 makes them wrong. "Pelin säännöt" and "Pisteytys" are always open.
- **Explicit Non-Goals:** remembering which sections were open.

## 3. Contract & Architecture

- **Frontend Slice (`@sanakenno/web`):**
  - The three sections use native `<details>` with the chevron and focus style of `Collapsible`. They are closed each time the modal opens, and several can be open at once.
  - A closed section is as tall as the heading of the card is now, with the same icon and title size.
  - The device rows inside "Asenna sovelluksena" work as now.
- **Version History:** `Skip` (covered by the bullets of Specs 98 to 100)

## 4. Acceptance Criteria & Verification

- [x] **UI Interaction:** the sections start closed, open by click and by keyboard, and are closed again when the modal is reopened.
- [x] **Visual Inspection:** rules closed and open at 390px & 1280px, both themes.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
