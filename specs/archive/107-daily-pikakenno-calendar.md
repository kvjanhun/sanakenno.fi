# Spec 107 — Daily Pikakenno: Calendar & Admin

- **Status:** `shipped`
- **Execution:** `sequential`
- **Branch:** `spec/105-106-queue`

## 1. Objective

Give Pikakenno one game per `Europe/Helsinki` day from a calendar of its own, which fills itself and which the curator can change in the admin. First of six specs (107–112) that make Pikakenno a full game at `/pikakenno`.

## 2. Invariants & Non-Goals

- Pikakenno is free for everyone. It has an opening switch of its own (`isQuickGameOpen`), separate from the supporter features, and stays closed in production until the curator opens it.
- The calendar is independent of the main rotation: one row per date in a table of its own. The main game's tables, endpoints and rotation do not change.
- A day's Pikakenno shares at most two letters with the same day's Sanakenno, and a letter set is not repeated while unused ones are found.
- Words follow the shared blocked and accepted words until the day arrives. The first request of the day stores its word list, which then stays the same, as in the main game.
- Future games are never sent to players.
- Not here: the game view (108), saved progress and statistics (109). The random game endpoint stays until 108.

## 3. Contract & Architecture

- Migration `0018-quick-games`: table `quick_games` (`date` primary key, `letters`, `center`, `computed_data` null until the day arrives, `created_at`, `updated_at`).
- `packages/server/src/features/quick-game/`: `quick-game-access.ts`, `quick-game-generator.ts` (pure), `quick-game.queries.ts`, `quick-game.routes.ts`, `admin-quick-game.routes.ts`.
- The calendar starts on the first day that anyone asks for it. Missing days up to 30 days ahead are filled when today's game is missing or when the admin opens the calendar, and up to 60 when the admin asks for more.
- `GET /api/quick-game?date=YYYY-MM-DD` (default today): number, date, letters, words and maximum score. `403` when closed or for a future date, `404` before the first day.
- `GET /api/supporter` also returns `quick_game`.
- Admin (`/api/admin/quick-games`): `GET /` lists days, `GET /preview` gives the five centers of a letter set, `PUT /:date` sets the letters and center, `POST /:date/redraw` draws a new game. Only days after today can be changed. Saving asks for confirmation (`requires_force`) when the word count is outside 20–45, there is no pangram, the letters are too close to that day's Sanakenno, or another day has the same letters.
- Admin UI: a switch between Sanakenno and Pikakenno. Pikakenno shows its own calendar tab and the shared "Estetyt sanat" and "Sanadata" tabs.

## 4. Acceptance Criteria

1. The first request makes a game for today, and later requests on the same day return the same game with the same words, even after a word is blocked.
2. A gap of several days is filled without missing or repeated dates.
3. Filled days follow the size, similarity and no-repeat rules.
4. A future date is refused, a date before the first day is not found, and everything is refused when closed.
5. Today and past days cannot be changed in the admin; a future day can be edited and redrawn, with a confirmation for unusual games.
6. Blocking a word changes the word count of a future day.
