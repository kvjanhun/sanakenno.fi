# Spec 84: Two Open Tabs Never Lose Each Other's Progress

Status: shipped
Branch: spec/84-multi-tab-progress-merge
Execution: sequential
Depends on: Spec 83

## 1. Objective

A player with the game open in two tabs or windows keeps every word and hint found in either. Each tab writes its whole in-memory puzzle state to `sanakenno_state_<slot>`, on every accepted word, every 15 s and on blur, so a stale tab erases what the other one saved. Requested directly by the curator on 2026-12-26.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - **Local progress is a union:** a save never removes a word or hint that is already stored for the slot. Elapsed time never decreases. Clearing is the only exception.
  - **Only valid words count:** a word enters `foundWords` in memory only after its hash is in the puzzle's `word_hashes`. `loadState` still drops stored words that are no longer valid.
  - **Clearing wins:** logging out or deleting data in one tab must not be undone by another open tab, its queued sync payloads or a late server response, even if that tab never received an event.
  - **Slot identity:** state is keyed and compared by `puzzle_number`, never `display_number`.
  - **Streak (Invariant #6):** absorbed words keep the date and `is_daily` rules that `loadState` uses.
- **Explicit Non-Goals:**
  - Server, API, DB or scoring rule changes, or changes to the shape of `sanakenno_state_<slot>`. One new key is added (the clear marker below).
  - Recovering words that could not be stored because of a quota error.
  - Live sync of themes, settings or login between tabs.
  - Merging play time across tabs (the larger value wins).

## 3. Contract & Architecture

- **Frontend Slice (`@sanakenno/web`, `features/gameplay`):**
  - **Clear marker:** `clearAllLocalProgress()` ends by writing a new unique value to `sanakenno_progress_cleared_at`. Each tab remembers the value its in-memory board was loaded under. `saveState`, `submitWord`, `unlockHint` and `absorbStoredProgress` compare it synchronously before reading state. If it differs, the tab synchronously empties words, score, hints, `scoreBeforeHints` and elapsed time, bumps `timerEpoch`, remembers the new value and then runs `loadState()`. `saveState` writes nothing in that case. A missing slot key alone is not a sign of clearing, since a quota error can also cause it.
  - **Merge on write:** a pure function merges the stored and in-memory `PersistedPuzzleState`, and `saveState` uses it before every write.
    - Words: stored ones first, then new in-memory ones. The score is recalculated from the merged words with all puzzle letters, centre included.
    - Hints go through `filterVisibleHintIds` on both sides. `scoreBeforeHints` is null without hints, otherwise the larger value among the sides that have hints.
    - Elapsed time is the larger of the two, with the stored side read through `resolvePersistedElapsedMs`. Legacy fields are dropped. Missing or non-array lists count as empty.
    - `saveState` cannot hash, so an invalid stored word may stay stored until the next `loadState`.
  - **Absorb:** `absorbStoredProgress()` returns without any state change or write when storage holds no word or hint that memory lacks. Otherwise it validates only the missing words by hash. After the await it applies the result only if the puzzle object and the clear marker are unchanged, and only for words still in storage. Words, hints and `scoreBeforeHints` come from one stored snapshot and are applied in one `set`, then the local stats record is updated. It never writes the slot key, and it does not touch the typed word, the timer, `timerEpoch`, the hint deck's open or closed state or any celebration, and shows no toast.
  - **When it runs:** on a `storage` event for the current slot's key or the clear marker, when the page becomes visible, on a persisted `pageshow`, and in `submitWord`.
  - **`submitWord` order:** the length, centre and letter checks stay synchronous and first. Then absorb, then hash the word. After the last await, storage is read again synchronously, and both memory and stored words are checked. If the word is already there, `"Löysit jo tämän!"` shows when the typed word is still the submitted one, otherwise it returns silently (a double Enter). Scoring uses the state after the await.
  - **`loadState` race:** after hashing, `loadState` stops if the puzzle object changed or a newer `loadState` has started. It then reads storage again. If the key is gone, it resets the board. Otherwise it removes only the words it proved invalid from the current stored state and never writes back the old snapshot. Memory gets the validated words still stored, plus words accepted in this tab since the run started. Stored words it has not hashed stay stored and go through `absorbStoredProgress`.
  - **Sync queue (`features/player-sync`):** the pending queue remembers the clear marker it was filled under, and `flushPendingSync` discards it if the marker has changed. `flushPendingSync` and `pullAndMerge` read the marker before each request and ignore the response if it changed meanwhile.
  - `useGameStore.ts` and `useAuthStore.ts` stay under 500 lines: the merge, marker helpers, listeners, hash validation and stats-record write live in their own modules.
- **Version History:** Skip until the curator approves wording for the whole batch.

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **Pure merge (`tests/unit/`):** union of words and hints, larger elapsed time, `scoreBeforeHints` rules, score matches the merged words, legacy entries without `elapsedMs`.
- [x] **Two tabs (`tests/unit/`, real store and `localStorage`):**
  - Another tab saves word X, then this tab saves by `tickTimer` or finds word Y without having received an event: storage holds X and Y.
  - A `storage` event adds X to this tab's words and score, and keeps the typed word, `timerEpoch` and the hint deck as they were.
  - A `storage` event with nothing new, or for another slot, causes no state change and no write of the slot key.
  - Submitting X here after the other tab found it shows `"Löysit jo tämän!"` and is not scored or reported as a failed guess. A double Enter stays silent.
  - A stored word that is not in the puzzle is never absorbed.
  - Words and a hint absorbed together do not raise `best_no_hint_score`.
  - The stats record after both tabs have played counts all words of both.
- [x] **Clearing (`tests/unit/`, no event delivered unless stated):**
  - Another tab clears and this tab ticks: nothing comes back. If the other tab also saved a new word, only that word is stored.
  - After a missed clear, `unlockHint` and `submitWord` put no old words in state, stats or the sync payload.
  - With an event, this tab's board empties at once.
  - A sync payload queued before the clear is never sent, and a response to a request from before the clear is not applied.
  - After a quota error on save, words stay in memory and are not treated as cleared.
- [x] **`loadState` race:** a word accepted during hashing survives, a word another tab saves during hashing stays stored, a clear during hashing stays cleared, and a puzzle change during hashing does not move words between puzzles.
- [x] **Real browser:** two pages in one Chrome profile each find a word, and after a reload both words are there. Clearing in one page while the other keeps playing does not bring old words back.

### Visual & Mechanical Gate

- [x] **Visual Inspection:** none beyond the baseline, since no view changes.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%.
