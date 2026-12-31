# Spec 132: Game Suggestions in Their Own Tab

Status: shipped
Branch: spec/132-suggestion-view
Execution: isolated

## 1. Objective

Let the admin choose the center letter of a suggested game before adding it, and go through suggestions on a phone without scrolling between the editor, the suggestion and the word list.

## 2. Invariants & Non-Goals

- **Admin UI only:** no change to endpoints, schemas, queries, the scoring of suggestions or the save rules. `GET /api/admin/suggestion` already returns live counts for all seven centers.
- **Rejections stay:** a rejection is stored as now, for one center or for the whole set (`*`), and is still listed in "Hylätyt".
- **Editor stays:** `PuzzleEditor` keeps its navigation, center variations, manual form and word list.
- **Out of scope:** adding games automatically, choosing the slot of a suggestion before it is added, filters for suggestions, and the text and closing time of the message about a blocked word (Spec 131).

## 3. Contract & Architecture

- **New tab "Ehdotukset"** after "Puzzlet", for Sanakenno only. The suggestion panel leaves `PuzzleEditor`. "Lisää pelejä" in the headroom warning opens this tab.
- **First suggestion at once:** opening the tab with no suggestion loads one. If loading fails, the error has a retry button.
- **Center letter:** the seven centers are shown with their words, points and pangrams, as in the editor. The suggested one is marked. Tapping another selects it, and the counts, the word list and the add button follow it. The reasons say which center they are about.
- **Words without a preview step:** the word list of the selected center is always shown, beside the suggestion on wide screens and under it on narrow ones. A word can be blocked there.
- **Actions**, always in view at the bottom:
  - "Lisää peli" adds the game with the selected center to the end of the rotation and loads the next suggestion. A notice gives its number and center, with "Avaa editorissa". It replaces the separate "Lisää ja seuraava".
  - "Ohita" shows the next suggestion without storing a rejection.
  - "Edellinen" returns to a skipped suggestion with its selected center.
  - "Hylkää" rejects the whole set. "Hylkää vain keskus X", beside the centers, rejects the selected center. Both load the next suggestion, and the notice has "Kumoa", which deletes the rejection and brings the suggestion back.
- **Same letters already in rotation:** when the server asks for a confirmation, the add button becomes "Lisää silti".
- **Kept between tabs:** the suggestions of the session, the selected centers and the position stay when another tab is opened, until the page is reloaded.
- **Targets:** an added game is not also declined, so the target of words and pangrams moves one step (Spec 130).
- **Version History:** `Skip (internal / admin)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests

- [x] **UI (`tests/unit/admin-suggestions-v2.test.tsx`):** choosing another center shows its words and saves the game with that center; a failed save keeps the suggestion; "Lisää silti" saves with force.
- [x] **UI:** "Ohita" and "Edellinen" keep the selected center and send the right declined keys; "Hylkää" and "Kumoa" store and delete the rejection and restore the suggestion.
- [x] **UI:** the suggestion survives a change of tab, and "Avaa editorissa" opens the added game.
- [x] **UI (`tests/unit/admin-editor-flow.test.tsx`, `admin-puzzle-editor.test.tsx`, `admin-components.test.tsx`):** the editor's preview tests use the manual form in place of the suggestion.

### Visual & Mechanical Gate

- [x] **Visual Inspection:** the tab at 390px and 1280px, in light and dark
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
