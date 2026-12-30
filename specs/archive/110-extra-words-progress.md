# Spec 110: Extra Words Sync & Achievement

Status: shipped
Branch: spec/extra-words-progress
Execution: sequential
Depends on: Spec 105

## 1. Objective

Found extra words of the daily game follow a supporter to their other devices, and finding them earns an achievement of its own. The curator approved this as step 6 of the plan "Pikakenno as a full game". Spec 110 covers Sanakenno and lays the ground for Pikakenno.

## 2. Invariants & Non-Goals

- Extra words still never change the score, rank, maximum, hints, statistics, streak, other achievements or share text. Their sync is apart from `player_puzzle_states`.
- Merging only adds words. No device or request can remove one that is saved.
- The server saves only words that are extra words of that puzzle now, and none for a future puzzle. A word that was saved stays saved when the curator later changes the word's decision.
- Players without the supporter features see no trace of the achievement, and the endpoint refuses them.
- Deleting local progress must not be undone by an answer that was already on its way.
- **Out of scope:** slang words (no permission), purchases, and the extra words of Pikakenno, which need its saved progress (Spec 109) and get a spec of their own.

## 3. Contract & Architecture

- **Shared Schemas / Logic (`@sanakenno/shared`):** `ExtraWordsSyncSchema` (`{ puzzles: [{ game, puzzle_number, words }] }`) is both the request and the answer. `EXTRA_WORDS_ACHIEVEMENT` stands beside `ACHIEVEMENT_DEFINITIONS`, and `evaluateAchievements` adds it only when it gets the number of extra words. The limits 5, 25, 75, 200 and 500 are provisional until the word list is final.
- **Kysely Queries (`@sanakenno/server`):** Migration `0020-player-extra-words` creates `player_extra_words` with one row per word, keyed by player, game, puzzle number and word. The rule for which words are a puzzle's extra words is shared with `GET /api/supporter/bonus-words/:number`.
- **Hono RPC Routes (`@sanakenno/server`):** `POST /api/player/sync/extra-words` saves the sent words and returns everything saved for the player. `401` without a session, `403` when locked, `400` on a bad body.
- **Frontend Slice (`@sanakenno/web`):** `features/bonus-words/` sends a puzzle's words soon after a find, and all of them after signing in or pairing, on returning to the app and on reconnecting. The achievement `"Löytöretkeilijä"` is last in `AchievementsList`, and a new tier is announced like the others.
- **Version History (`packages/shared/src/version-history.json`):** `Skip (locked in production)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **Unit / Domain (`tests/unit/achievements.test.ts`):** the achievement is absent without a count and reaches its tiers with one, leaving the others as they are.
- [x] **Integration (`tests/integration/extra-words-sync.test.ts`):** words of two devices merge and stay; other players' words stay apart; words that are not the puzzle's extra words, future puzzles, locked and signed-out requests are refused; a saved word outlives its decision; the normal sync does not change.
- [x] **UI Interaction (`tests/unit/extra-words-sync.test.tsx`):** a find is sent; words from another device appear on the board and count in the achievement; an answer that arrives after deleting progress brings nothing back; reaching a limit announces the tier; a locked player sends nothing and sees no achievement.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot stats`):** achievement list at 390px and 1280px.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
