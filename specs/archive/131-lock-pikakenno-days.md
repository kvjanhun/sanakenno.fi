# Spec 131: Lock Pikakenno Days Like Sanakenno Games

Status: shipped
Branch: spec/131-lock-pikakenno-days
Execution: isolated

## 1. Objective

Lock the words of a Pikakenno day when the day begins, as Sanakenno's are, and tell the admin how many coming games of both kinds a changed word affects.

## 2. Invariants & Non-Goals

- **Locked from midnight:** once a day has begun in `Europe/Helsinki`, no change to the blocked or accepted words changes its Pikakenno. Until now the words were stored at the day's first request, so a day that nobody had opened still followed later changes.
- **Coming days follow the lists:** a day after today still has no stored words and follows the blocked and accepted words.
- **Out of scope:** replacing a coming game that a blocked word leaves with too few words, changes to the Kotus word list, and the "Vaikutus" number in Sanatarkistus.

## 3. Contract & Architecture

- **Kysely Queries (`quick-game.queries.ts`):** `lockReachedQuickGames(db, today)` stores the words of every day up to today that has none stored. `countUpcomingQuickGamesWithWord(db, word, today)` counts the days after today whose letters and center can form the word.
- **Hono RPC Routes:** blocking, unblocking, accepting a word and undoing or changing an accepted decision call `lockReachedQuickGames` before the lists change. The responses get `affected_quick_games` beside `affected_puzzles`.
- **Admin:** one shared text for a blocked word in Estetyt sanat, Vaikeimmat sanat, Löydetyt sanat and the puzzle editor: `Sana "x" estetty: poistuu 3 tulevasta Sanakennosta ja 2 Pikakennosta.` Unblocking and accepting a word name both games too.
- **Admin:** success popups close by themselves after 3 seconds. Errors and warnings stay until closed.
- **Version History:** `Skip (internal / admin)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests

- [x] **Integration (`tests/integration/quick-game-lock.test.ts`):** blocking, unblocking, accepting and undoing a word leave today's and an earlier unopened day unchanged, change a coming day, and return the number of coming days.
- [x] **UI (`tests/unit/admin-status.test.tsx`):** a success message closes after 3 seconds, an error and a warning do not.
- [x] **UI (`tests/unit/admin-components.test.tsx`):** the popup names both games.

### Visual & Mechanical Gate

- [x] **Visual Inspection:** the popup at 390px and 1280px
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
