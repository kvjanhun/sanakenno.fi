# Spec 113: Extra Words in Pikakenno

Status: shipped
Branch: spec/extra-words-progress
Execution: sequential
Depends on: Spec 108, Spec 110

## 1. Objective

Supporters can find extra words in Pikakenno as in Sanakenno: separate points, the same words on every device, and an achievement of Pikakenno's own. The last part of step 6 in the plan "Pikakenno as a full game".

## 2. Invariants & Non-Goals

- An extra word gives no time and never changes the score, rank, statistics, streak, the other achievements or the share text. Two players with the same normal words have the same result.
- Only the first try of a day saves extra words. In a replay they still show their points, but are not saved, sent or counted.
- Pikakenno is free and extra words are not, so both `isQuickGameOpen` and `isSupporterUnlocked` have to be open. A player without the features sees no trace of them.
- The words come from the same list as in Sanakenno, and blocked words are left out. The API sends only hashes, and none for a future day.
- The two games never mix: a word found in one does not count in the other's achievement.
- **Out of scope:** slang words, purchases, showing the extra words that were missed, and the card of the achievement in Pikakenno's list of achievements, which comes with that list.

## 3. Contract & Architecture

- **Shared Schemas / Logic (`@sanakenno/shared`):** `ExtraWordsGame` gains `pikakenno`. `QUICK_EXTRA_WORDS_ACHIEVEMENT` (`"Pikalöytäjä"`) has the provisional limits 3, 15, 50, 125 and 300.
- **Hono RPC Routes (`@sanakenno/server`):** `GET /api/supporter/quick-bonus-words/:number` gives the hashes of a day's extra words by the game's number: `400` bad number, `403` locked or closed, `404` for a day that is unknown or has not arrived. `POST /api/player/sync/extra-words` also takes `pikakenno`, with the game's number as `puzzle_number`. `player_extra_words` does not change.
- **Frontend Slice (`@sanakenno/web`):** `features/bonus-words/` handles both games. Pikakenno's words are in `sanakenno_quick_bonus_<number>`. The game view shows the found ones with their own points, and so does the result. A new tier of the achievement is announced over the found words, so that it hides neither the typed word nor the keys.
- **Version History (`packages/shared/src/version-history.json`):** `Skip (locked in production)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **Integration (`tests/integration/quick-extra-words.test.ts`):** a day's extra words follow its letters and leave out its own and blocked words; future, unknown, closed and locked requests are refused; the sync saves valid words of a reached day and keeps the games apart.
- [x] **UI Interaction (`tests/unit/quick-extra-words.test.tsx`):** an extra word gives points of its own but no time or score; it is kept over a reload, sent, and counted only in Pikakenno's achievement, whose new tier is announced; a replay saves nothing; a locked player gets the normal answer for an unknown word.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot quick`):** the game and the result at 390px and 1280px, and the announcement at 390px.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
