# Spec 85: Paired and Merged Devices Keep Their Player

Status: shipped
Branch: spec/85-paired-device-keys
Execution: isolated

## 1. Objective

A device paired by code or link stays the same player after its session expires, and a player can remove their other devices, and `scripts/dedup-cloned-players.ts --apply` never strands a device or loses words. Requested and approved by the curator on 2026-12-27.

Three faults, each reproduced against the real server code and an in-memory database:

- **Pairing:** `useTransfer` stores a session token but no working key: none for a code, and the used ticket's ID for a link. After 90 idle days `initialize()` has nothing to recover with, so it creates a new player and uploads the device's progress to it.
- **Lost key:** the script deletes the duplicate's `players` row and its `player_key_hash`. A browser still holding that key gets `400` from `/auth/transfer/use` and becomes a new player again.
- **Lost words:** the script reads all progress before its write transactions. A word saved in between is overwritten.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - Only SHA-256 hashes of keys are stored on the server. Raw keys never appear in logs or script output.
  - Recovery by key keeps the existing `player_id`. A transient error never creates a player.
  - Rotating the key revokes every other key and session of the player.
  - The script merges only on exact millisecond `(puzzle_number, started_at)` matches and is a dry run by default. One match alone can be a coincidence, so it counts only when one player's words in that puzzle contain the other's. Other single matches are reported and left alone.
  - SQLite and Turso behave the same.
- **Explicit Non-Goals:**
  - Devices whose session has already expired without a key. Nothing on them identifies the old player.
  - Finding clones that hold only `started_at = 0`. The current client always sends 0, so the script cannot recognise them.
  - Merging `players.preferences`. Devices keep their own settings locally.
  - Listing devices or removing a single one.
  - The refactoring in PR 11.

## 3. Contract & Architecture

- **Database:** migration `0015-add-player-keys` and the baseline create `player_keys` (`key_hash TEXT PRIMARY KEY`, `player_id` referencing `players(id) ON DELETE CASCADE`, `created_at`) with an index on `player_id`. It holds the additional keys of a player. `players.player_key_hash` stays as it is.
- **Kysely Queries (`player-auth.queries.ts`):**
  - `createDeviceKey(trx, playerId)` stores a new hash and returns the raw key.
  - `findPlayerIdByKey` looks in `players` first, then in `player_keys`.
  - `rotatePlayerKeyAndInvalidateOtherSessions` also deletes the player's `player_keys` and transfer tickets.
- **Hono RPC Routes (`player-auth.routes.ts`):**
  - `POST /auth/transfer/use` returns `player_key` when a ticket was redeemed, created in the same transaction. Redeeming by key returns none, since the caller has it, and the key is looked up again under the write lock.
  - New `POST /auth/device-key` (Bearer, rate limited, optional `player_key`) returns the sent key when it belongs to the player and a new one otherwise, for devices that were paired earlier.
  - `POST /auth/transfer/create` accepts any valid key of the player where it checks `player_key`.
  - Every write for the signed-in player (key change, device key, transfer ticket) reads the session again under the write lock, and answers `401` if it was revoked meanwhile.
- **Shared Schemas:** optional `player_key` on `TransferUseResponseSchema`, so old cached clients and a rolling deploy keep working.
- **Frontend Slice (`features/player-sync`):**
  - `useTransfer` stores the returned key together with the token.
  - `initialize()` checks the stored key once with `/auth/device-key` when the session is valid, and marks it in `sanakenno_player_key_confirmed`. The answer is stored only if the token and key are still the ones it was requested with. A failure is ignored and retried at the next start.
  - A signed-in player gets "Poista muut laitteet" in `SyncModal`. After a confirmation it calls the existing `rotatePlayerKey`. Removed devices keep their local progress and continue as players of their own. If the answer is lost, the next start checks the key again.
- **Script (`scripts/dedup-cloned-players.ts`):**
  - `--apply` handles each cluster in one write transaction that reads the members' rows again, checks that they still belong together, merges, moves the duplicates' `player_key_hash` and `player_keys` to the kept player, and only then deletes.
  - Writes only rows that changed, several per statement, to stay within Turso's 5-second limit for interactive transactions.
  - Never runs migrations. If `player_keys` is missing it stops and says that the release must be deployed first.
- **Version History:** `Player-facing (Finnish bullets):` "Parannuksia synkronointiin." (the curator's wording)
- **Manual / External Steps:** after the merge has deployed, back up the Turso database, then run the script as a dry run and with `--apply`.

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **Pairing end to end (`tests/integration/`, real store against the real server):** a device paired by code, and one paired by link, whose session expires keeps its `player_id`, and no `players` row is added.
- [x] **Already paired device:** a valid session without a key gets one at start and later recovers with it. A failed request changes nothing. A key that arrives after logout or re-pairing is not stored.
- [x] **Keys:** a used or expired ticket creates no key. After removing other devices every earlier key, ticket and code gets `400`, this device still recovers, and a lost answer does not strand it.
- [x] **Races:** a removed device whose request was already under way gets no key or ticket, and a player merged meanwhile gets a key that opens the kept player.
- [x] **UI:** removal needs a confirmation, shows a failure in place, and is not offered to a guest.
- [x] **Migration:** `0015` applies on a database at `0014` with its rows intact, on SQLite and local libSQL.
- [x] **Script (SQLite and local libSQL):**
  - The deleted player's key signs in to the kept player.
  - A word, and a new puzzle, saved between the scan and the transaction survive, for the kept and the duplicate player.
  - A chain of 12 players becomes one, others are untouched, and a second `--apply` changes nothing. A dry run leaves every table identical. A database without `player_keys` is refused unchanged.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot sync-signed sync-remove`):** both views inspected at 390px & 1280px.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%.
