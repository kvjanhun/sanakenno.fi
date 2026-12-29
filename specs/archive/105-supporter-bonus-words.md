# Spec 105: Supporter Bonus Words

Status: shipped
Branch: spec/105-106-queue
Execution: sequential

## 1. Objective

Let the curator mark a reviewed word as a bonus word: accepted in the normal game only for supporters, with points of its own that never touch the score, the rank or the maximum. Buying is not part of this spec, so the feature is open on staging and in development and locked in production.

## 2. Invariants & Non-Goals

- Bonus words never change `word_hashes`, `hint_data`, `max_score`, ranks, hints, statistics, achievements, streaks, the share text or synced progress. Two players with the same normal words always have the same score.
- A word is free for everyone (`accepted`), a bonus word (`bonus`) or neither. Words accepted before this spec stay free.
- Blocking a word removes its bonus decision, like an accepted one.
- Bonus words apply to every puzzle at once, frozen ones included, because they do not change the puzzle. A word that is already in a puzzle's own list is never also its bonus word.
- When every normal word is found the keys stay disabled, as before, also for bonus words.
- Future puzzles stay locked. The API sends hashes only.
- No word list is committed to this public repository. Words enter only through the curator's review.
- **Out of scope:** purchases and per-player access, sync of bonus words between devices, bonus words in the revealed word list, and any mention of the feature to players who do not have it.

## 3. Contract & Architecture

- **Shared Schemas / Logic (`@sanakenno/shared`):** `WordDecisionSchema` gains `bonus`. `SupporterStatusResponseSchema` (`{ unlocked }`) and `BonusWordsResponseSchema` (`{ puzzle_number, word_hashes }`).
- **Kysely Queries (`@sanakenno/server`):** Migration `0017-word-decisions-bonus` rebuilds `word_decisions` with the wider `CHECK`, keeping every row. `getBonusWords(db)` in `custom-words.queries.ts`.
- **Hono RPC Routes (`@sanakenno/server`):** `features/supporter/`: `GET /api/supporter` and `GET /api/supporter/bonus-words/:number` (`400` bad number, `403` locked or future puzzle, `404` inactive). `isSupporterUnlocked()` is true when `APP_ENV=staging` or `SUPPORTER_PREVIEW=true`, which the server's `dev` script sets. It is the one place that a later purchase spec replaces.
- **Admin (`@sanakenno/admin`):** `WordReview` gets the button `"Lisäsanaksi"` and the filter `"Tukijoiden lisäsanat"`. The filter for accepted words is `"Kaikille hyväksytyt"`.
- **Frontend Slice (`@sanakenno/web`):** `features/bonus-words/` keeps found bonus words in `sanakenno_bonus_<slot>`, apart from the board state. A word that is not in the puzzle is checked against the bonus hashes before it counts as a failed guess. A hit shows `+N` with `"Lisäsana!"`. The found ones stand under the found words with their own points. Deleting local progress deletes them too.
- **Version History (`packages/shared/src/version-history.json`):** `Skip (locked in production)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **Integration (`tests/integration/bonus-words.test.ts`):** the migration keeps old decisions; a bonus decision leaves `computed_data` of every puzzle untouched and appears for a frozen puzzle; changing `accepted` to `bonus` takes the word out of unfrozen puzzles; blocking removes it; locked, future and malformed requests are refused.
- [x] **UI Interaction (`tests/unit/bonus-words.test.tsx`):** a bonus word is accepted without changing score, found words or sync and without a failed guess; a repeat is refused; found ones survive a reload and go away with deleted progress; a locked player sees `"Ei sanakirjassa"`.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot bonus`):** found bonus words at 390px and 1280px.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
