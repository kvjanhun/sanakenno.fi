# Spec 127 — Pikakenno: Space for Notifications and Ending Early

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Keep an empty space of a banner's height between the time bar and the typed word, and in the same place on the result, so that a banner never covers or moves anything. Let the player end a running game before the time is up.

## 2. Invariants & Non-Goals

- The space is there also when no banner shows, and has the same place on the page in the game and its result.
- The points and seconds of a word stay in the message bar below the typed word.
- Ending early counts as a try. The run is saved like one whose time ran out: it can be the day's best, the third one ends the day, and one played for fun saves nothing.
- `"Lopeta peli"` is beside the found words, on the pause screen, and below `"Jatka"` for an unfinished run. The pause lasts until the press that brings the player back is over, so that the button can be pressed.
- A question comes first. The clock stands still and the letters are covered while it is open.
- Sanakenno's banner and its questions stay as they are.

## 3. Contract & Architecture

- `NotificationSpace` holds `AnnouncementBanner`, and `TOP_CLASS` gives what is above it the same height in both views.
- `ConfirmDialog` is the shared question, and `RevealDialog` is built on it.
- The buttons call the store's `endEarly`, which ends the run on screen with `finish`, or first opens one that waits to be continued. The result says `"Peli päättyi!"` when time was left.

## 4. Acceptance Criteria

1. The space is at the same height in the game and its result, at 320, 390 and 1280 px.
2. After `"Takaisin"` the game goes on with the same time.
3. After `"Lopeta peli"` the result has the words, points and time so far, and the try is used.
4. Ending the third try early ends the day.
5. The buttons on the pause screen and below `"Jatka"` do the same. If another tab has ended the run, no new try is used.
