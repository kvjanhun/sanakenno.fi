# Spec 77: No Dead Dictionary Links for Custom Words

Status: shipped
Branch: spec/77-custom-word-dictionary-links (delivered in the shared batch PR from `batch/docs-and-dictionary-links`)
Execution: sequential
Depends on: Spec 76

## 1. Objective

Render custom words (accepted in `"Sanatarkistus"`, absent from Kotus) as plain text instead of linking them to an empty Kielitoimiston sanakirja page.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - **Kotus words are untouched:** They keep their Kielitoimiston sanakirja link, canonical hyphenated lemma and label.
  - **No spoilers:** `GET /api/puzzle*` exposes custom words only as SHA-256 hashes, like `word_hashes`. Plain-text custom words appear only in `GET /api/puzzle/:number/words`, which refuses today's and future puzzles.
  - **Frozen puzzles stay verbatim:** The flag is derived when a puzzle is served. `computed_data`, scores and word counts do not change, and there is no migration.
  - **No extra DB round trips:** The check uses the in-memory Kotus wordlist, not `word_decisions`, so a custom word in a frozen puzzle stays flagged even after its decision is undone.
  - **Offline caches keep working:** Puzzle responses cached in `localStorage` without the new field still load, and link every word.
- **Explicit Non-Goals:**
  - Links to any third-party dictionary, in the game or in admin.
  - Lookup links on the admin `WordReview` card: its candidates are by definition absent from the Kotus wordlist.
  - A visible `"Lisäsana"` badge, or hyphenated lemmas for custom words.

## 3. Contract & Architecture

- **Shared Schemas (`packages/shared/src/schemas/puzzle.ts`):** Add optional `custom_word_hashes: string[]` to `PuzzleResponseSchema` and optional `custom_words: string[]` to `PuzzleWordsResponseSchema`.
- **Server (`@sanakenno/server`):**
  - `wordlist.ts`: `filterCustomWords(words)` returns the words whose normalized form is not in the loaded Kotus wordlist, and `[]` when no wordlist is loaded.
  - `puzzle.routes.ts`: Fill `custom_word_hashes` in `toPuzzleResponse`, and `custom_words` in `/:number/words` in the same display form as `words`.
- **Frontend (`@sanakenno/web`):**
  - `DictionaryWord.tsx`: Renders a Kotus link, or a plain `<span>` when the word has no entry.
  - `useCustomWords.ts`: Hashes the player's found words and compares them with `custom_word_hashes`.
  - `FoundWords.tsx` (collapsed pills and full list) and `PuzzleWordsModal.tsx` use `DictionaryWord`.
- **Version History (`packages/shared/src/version-history.json`):** Player-facing (Finnish bullets):
  - `"Korjattu lisäsanojen sanakirjalinkit"`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **Unit / Domain (`tests/unit/wordlist.test.ts`):** `filterCustomWords` returns only non-Kotus words, treats hyphenated Kotus lemmas as Kotus words, and returns `[]` for an empty wordlist.
- [x] **Integration (`tests/integration/admin-word-review.test.ts`):** After a word is accepted, its puzzle serves its hash in `custom_word_hashes` and never its plain text; once the puzzle is past, `/:number/words` lists it in `custom_words`, also after the decision is undone.
- [x] **UI Interaction (`tests/unit/GameplayComponents.test.tsx`, `tests/unit/PuzzleWordsModal.test.tsx`, `tests/unit/gameplay-flow.test.tsx`):** Custom words have no link and Kotus words keep theirs in both views; a response without the new field links every word.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot puzzle-words`):** Baseline and word list views inspected at 390px and 1280px.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%.
- [x] **Docs:** Update the Kotus lemma invariant in `PROJECT_MAP.md` and remove the idea from `specs/00-backlog.md`.
