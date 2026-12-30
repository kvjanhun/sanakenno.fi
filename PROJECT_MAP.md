# Sanakenno 2.0 — Project Map

High-level map of what exists in `sanakenno.fi` and core domain invariants.

## Workspace Layout

```text
sanakenno.fi/
  .agents/                   # Agent skills shared by Antigravity & Claude Code (`skills/*/SKILL.md`) & Antigravity Remote VM bootstrap (`environment.json`)
  .claude/                   # Claude Code harness: symlinks to the shared skills, loop & critic subagents (`agents/`), Claude-only mechanics (`rules/claude-code.md`), permissions & hooks (`settings.json`, `hooks/guard-main.mjs`)
  AGENTS.md                  # Agent-first operating rules & 1-Screen Curation Brief mandate
  OPEN_SOURCE_LICENSES.md    # Comprehensive open source & open data license attribution
  PROJECT_MAP.md             # Current architecture & domain invariants
  Dockerfile                 # Single-pass native build + slim runtime container (Node 22 Alpine, commit.txt stamp)
  scripts/
    admin-session.ts         # Opens an admin session in the local dev SQLite file and prints its cookie (`pnpm run admin:session`; refuses Turso & production)
    filter-kotus-wordlist.ts # Kotus dictionary filtering & hyphenated lemma extractor
    screenshot-targets.ts    # Desktop/mobile screenshot scenario targets (incl. settings, version-history, long-word & rules) & CDP action builders
    screenshot-supporter-steps.ts # Steps that open the supporter features for a screenshot
    screenshot.ts            # Single-CDP headless Chrome screenshot runner with auto server boot
  .github/workflows/ci-web.yml# GitHub Actions CI, `sanakenno-staging` per-PR previews & tag cleanup, and `sanakenno` Cloud Run prod deploy (incl. /api/health & /commit.txt parity check)
  specs/                     # Sequenced specs driving autonomous implementation
    archive/                 # Shipped historical specs (superseded point-in-time slices)
  packages/
    shared/                  # @sanakenno/shared — Pure Finnish game logic (finnish primitives, scoring, hint-data, inflection-hint, stats, achievements, sync-merge, kotus lemma links, share-text, honeycomb-theme, palette-preference, display-settings, auth-types), unpadded CalVer `version-history.json` & helpers (`APP_VERSION`, `VERSION_HISTORY`), & bounded Zod schemas
    server/                  # @sanakenno/server — Hono RPC API + Kysely Turso/SQLite layer + Cloud Run edge middleware
      src/
        edge-middleware.ts   # Canonical 302 host redirect (www -> sanakenno.fi), staging `X-Robots-Tag: noindex, nofollow` & `/robots.txt` (`APP_ENV=staging`), single-config hono/secure-headers security headers, immutable `/assets/*` caching, zero-DB MAINTENANCE_MODE app & PWA static serving, and the app with its own title at `/pikakenno` and `/pika` while Pikakenno is open
        lib/                 # Shared server utilities (@hono/zod-validator error hook helper, request host parsing)
        db/                  # 19-table Kysely Database<Schema> (incl. `word_decisions` & `puzzles.frozen_at`), dual SQLite (BEGIN IMMEDIATE) & repo-owned Turso/libSQL dialect (libsql-dialect.ts), pre-commit interactive & single-write transient retry policy with Cloud Logging `db_retry` JSON warnings (retry.ts), unified async 0001-0018 migration runner with post-commit backfill, freeze stamping, & lock-free unfrozen-puzzle recompute hooks that re-check letters and word lists (async-migrations.ts, migration-helpers.ts), development & staging seed (seed.ts: two extreme puzzles plus normal-sized ones absent from production, epoch set so a fresh database opens on a normal puzzle)
        features/
          health/            # System health, rotation headroom & public `APP_VERSION` (GET /api/health)
          puzzle/            # Finnish 29-bit bitmask wordlist engine with multi-instance-safe `extraWords` (wordlist.ts, wordlist-helpers.ts, custom-words.queries.ts), DB-persisted precomputed puzzle payloads (`puzzles.computed_data`) + `frozen_at` schedule freeze & lock-free unfrozen-only recomputes that re-check letters and word lists (`puzzle-freeze.queries.ts`) + scalar metadata (`max_score`, `word_count`, `pangram_count`) covered by `idx_puzzles_active_meta`, pure rotation/freeze/wrap-headroom helpers with post-wrap append safety (`puzzle-rotation.ts`), daily/slot puzzle & revealed-words RPC (GET /api/puzzle, /api/puzzle/:number, /api/puzzle/:number/words) & single-query archive (GET /api/archive)
          player-auth/       # Passwordless player Bearer auth (POST /api/player/auth/init, /api/player/auth/logout), a lasting sign-in key per device (`players.player_key_hash` plus additional keys in `player_keys`, hashes only; issued on ticket redemption and by POST /api/player/auth/device-key), key change that revokes every other session, key and open ticket (POST /api/player/auth/rotate), 90d sliding session renewal (<45d threshold on GET /api/player/me), atomic single-use 15-min transfer tickets & 6-digit PIN pairing (POST /api/player/auth/transfer/ticket, /api/player/auth/transfer/create, /api/player/auth/transfer/use), Resend EU delivery with 502 error propagation & post-send cooldown commit, sliding-window rate limiters, active device count (GET /api/player/me)
          player-sync/       # Canonical single-table (`player_puzzle_states`) cross-device progress with monotonic `elapsed_ms`, allowlisted `hints_unlocked` sanitization, authoritative merged `state` + `stats_record` return on POST /api/player/sync/progress, revealed-puzzle freeze, bulk transfer upsert (player-sync-bulk.queries.ts) & preference sync, latest change first, with monotonic `hintNudgeDismissed`, `mergePalette` and `mergeDisplaySettings` merges (GET /api/player/sync, POST /api/player/sync/progress, POST /api/player/sync/preferences)
          telemetry/         # Hardened public gameplay telemetry with sliding-window rate limiters, persistent anonymous 32-hex `session_id` on achievements, & wordlist validation (POST /api/achievement, /api/failed-guess, /api/word-find)
          admin-auth/        # Google sign-in for the one address in `ADMIN_GOOGLE_EMAIL` (GET /api/auth/google/start, /api/auth/google/callback; OIDC code flow with state, nonce & PKCE in a 10-min `Lax` cookie, only at the `BASE_URL` host), 7-day admin cookie sessions & CSRF guardrails (POST /api/auth/logout, GET /api/auth/session)
          admin-puzzles/     # Puzzle CRUD with transactional `409` freeze & pre-frozen-index guards (`assertSlotMutable`), `combinations.in_rotation` sync (`combination-rotation.queries.ts`), swap, center override, precomputed `saved_words` variations, preview, plus extracted blocked-word (normalized with `word_decisions` cleanup of accepted and bonus words) & 14-day schedule sub-router (`admin-blocked.routes.ts`, `admin-blocked.queries.ts`; re-blocking an already blocked word recomputes before its `409`)
          admin-suggestions/ # Single-wave no-spoiler puzzle suggestion engine over active puzzles with live post-block `computePuzzle`/`computeVariations` fallback, precomputed recent-penalty & global letter-balance stats, whole-set (`center = '*'`) & sibling-center (-45) rejections, curated pangram quality & combinations browser (GET/POST/DELETE /api/admin/*)
          admin-analytics/   # Achievement, failed-guess, per-puzzle word-find & qualifying-slot SQL-filtered cross-puzzle hardest-words telemetry aggregations (GET /api/admin/*, including GET /api/admin/word-finds/hardest)
          admin-word-review/ # One-word-at-a-time SQL-filtered (`NOT IN`) failed-guess review queue & reversible custom-word decisions (`word_decisions`: `accepted` for everyone, `bonus` for supporters, `rejected`; GET/POST/DELETE /api/admin/word-review*)
          quick-game/        # Daily Pikakenno behind `isQuickGameOpen` (quick-game-access.ts): a calendar with one game per date in `quick_games` that fills itself (quick-game.queries.ts, quick-game-generator.ts), the game of a day that has arrived (GET /api/quick-game) & the admin's calendar (admin-quick-game.routes.ts; GET/PUT/POST /api/admin/quick-games*)
          supporter/         # Supporter features behind `isSupporterUnlocked` (supporter-access.ts): the lock's state & hashes of a puzzle's bonus words (GET /api/supporter, /api/supporter/bonus-words/:number)
    admin/                   # @sanakenno/admin — Lazy-loaded TanStack Query admin panel with `OkJson` Hono RPC client (`api/admin-client.ts`; `api/auth-failure.ts` reports 401/403 to `useAdminStore`, which returns to login on 401, refreshes a stale CSRF token on 403 without retrying the request, and stays signed in with an error when logout fails) and derived-state `PuzzleEditor` (`PuzzleSlotControls` with disabled frozen controls, read-only variation preview & `"Luo uutena pelinä"` clone, plus AdminLayout headroom banner, AdminPrimitives, LoginPage (one "Kirjaudu Googlella" link & `login_error` messages from `login-error.ts`), usePuzzleEditorQueries, VariationsGrid, WordList, AdminWordListPanel, ManualPuzzleForm, BlockedWords, Schedule, a switch to Pikakenno with its calendar QuickGames, CombinationsBrowser, SuggestionPanel, SuggestionRejections, Stats, WordData, WordFinds, HardestWords, WordReview, useAdminStore)
    web/                     # @sanakenno/web — React 19 + TanStack Query + Hono RPC client + lucide-react icons
      src/
        api/                 # Typed player Hono RPC client (hc<AppType>) in client.ts
        pwa.config.ts        # PWA manifest, service worker registration, Workbox runtime caching & vite:preloadError recovery
        features/
          gameplay/          # Core gameplay UI (GameplayView, GameplayModals, and three parts that Pikakenno uses too: GameHeader, SharedModals and PlayAreaLayout, on which PlayArea is built, with Honeycomb, WordInput, MessageBar and the game keys in the chosen layout: GameControls below the honeycomb, SideKeys beside it or WordBar beside the word, all built on ControlButton or usePressAction.ts, with ShareCopied for the "Kopioitu!" bubble, RankProgress with RankBarFill, FoundWords, HintPanels with HintParts & HintMatrixTable in a fixed 172px deck that, on screens too short for the whole game, shrinks by the missing height, at most to 44px, while hints are hidden, staying full height from when the hint nudge shows until the player closes it with its X or opts out, opens hints or changes puzzle, AnnouncementBanner, Celebration), 3-fail hint nudge (8s auto-dismiss, Europe/Helsinki daily localStorage cap, player-synced permanent opt-out), announcements, hint-ids.ts, monotonic `elapsedMs` timer (useGameTimer.ts), gameplay-effects.ts, board persistence as a union across open tabs (board-storage.ts for save/load/absorb, with progress-merge.ts, progress-stats.ts, clear-marker.ts and the other-tabs.ts listeners), offline puzzle cache (storage.ts / usePuzzleQuery.ts), midnight query invalidation (useMidnightRollover) with the daily query polling while its loaded date is behind the Helsinki date (usePuzzleQuery.ts: 10s after a failed refresh, 60s while the server still answers with an earlier day), a board drawn only when the loaded puzzle's slot matches the requested one (otherwise the loading or error state shows), and hybrid state subscribed to `useAuthStore.syncRevision`
          modals/            # Statically bundled player modals (native <dialog> ModalShell, ArchiveModal with progress summary & "Seuraava pelaamaton" quick-jump that keeps the selected day when returning from its answer list, ArchiveCalendar, ArchiveDayPanel with word-count difficulty label, PuzzleWordsModal (it and ArchiveModal show a load error when offline with nothing loaded, retry on reconnect and keep loaded data when a refresh fails), StatsModal with AchievementsList, RulesModal on RulesParts, whose sections Pikakenno's rules share, with rules, scoring, and three sections that start closed each time: hints, app install (one device open at a time) & keyboard instructions, shared Collapsible (native <details>, optional exclusive `group`) and MenuRow (button row that opens another view), SettingsModal with 3-state cloud status & collapsible licenses, SettingSwitch, ControlLayoutChoices, VersionHistoryModal, NextPuzzleCountdown) and collapsible PrivacySection (GDPR Art. 13 & localStorage disclosure)
          player-sync/       # Lazy deduplicated player auth init (player-init.ts), local sync payload helpers (sync-local.ts), legacy raw-token recovery + player_key re-auth, a one-time check at start that gives a signed-in device a working key, debounced sync queue and keepalive, requests whose queue or answer is dropped when progress is deleted meanwhile, monotonic sync reconciliation with reactive `syncRevision`, foreground visibility/online PWA sync (useForegroundSync.ts), explicit-CTA guest 6-digit PIN SyncModal (SyncModalSubViews) that shows a code and link only from an issued transfer ticket (with "Luo yhdistämiskoodi" as the retry; its code field also takes a pasted `?connect=` link and sends only the ticket) and offers "Irrota tämä laite" when more than one device is connected and "Poista muut laitteet" to signed-in players, `ModalShell` ConnectBanner, both showing an API error's own message only for a non-401 status and a Finnish fallback otherwise (player-error-message.ts)
          supporter/         # useSupporterStatus: whether the supporter features and Pikakenno are open, with the last answer kept for offline play
          bonus-words/       # Supporters' bonus words beside the board: useBonusWordsStore, useBonusWords with an offline cache of hashes (bonus-storage.ts), and BonusWords with their own points below the found words
          quick-game/        # Pikakenno at `/pikakenno`, loaded lazily (quick-game-route.ts): QuickGameView on useQuickGameStore, with QuickGameStart, QuickGameBoard (QuickGameClock, the shared play area and found words), QuickGameResult and QuickRulesModal; the clock and its pauses (useQuickClock.ts), the day's first try and fetched games on the device (quick-storage.ts) & useQuickGameQuery
          theme/             # CSS custom property theme system: nine one-accent palettes, eight in the color of one rank each and the high-contrast `mono`, and `moni` (`"Tason mukaan"`, the default), whose color follows the rank on screen; usePaletteStore, which ignores a palette id it does not know, useDisplaySettingsStore for the key layout, color icons and rank bar (synced) and the last own color (kept on this device), reactive OS matchMedia useThemePreferenceStore, preference-sync, rank-colors.ts, which also sets `data-rank` on `<html>`, tone.ts for surfaces in a tier's color, ThemeSelector with the ColorChoices that SettingsModal also uses, ThemeToggle, NoHintMark for the medals of points "ilman apuja", RankDot, ModeIcon for "Vaalea", "Tumma" and "Automaattinen", and ColorIcon, which pairs a line icon with a color one from `assets/flat-color/`, Icons8 Flat Color Icons in part recolored or drawn for the app, and shows the one that `useColorIcons` picks)
        styles/              # CSS custom property design tokens (light/dark `color-scheme`, `rank-colors.css` for the colors of each rank, --color-* incl. the color roles that components use instead of the accent, --border-width*, --word-cursor-width, --font-*, @theme --default-border-width, @custom-variant dark, @source admin)
  tests/
    architecture.test.ts     # Mechanical boundary & monolith guardrails (Vitest `arch` node project)
    integration/             # In-memory Kysely SQLite + Hono testClient specs + edge middleware + migration tests + docs-to-code parity (docs-parity.test.ts) (Vitest `node` project)
    unit/                    # Fast Vitest + React Testing Library component & gameplay flow specs (Vitest `jsdom` project)
```

---

## Core Domain Invariants (Preserved from Sanakenno 1.0)

### 1. Puzzle Numbering (`slot` vs `display_number`)

Two numbers identify a puzzle and are **never** interchangeable:

- **`slot`** (`puzzle_number` in storage/API): Permanent primary key. Soft-deleted puzzles keep their `slot` forever so `player_puzzle_states`, `word_finds`, and `localStorage` keys stay valid. New puzzles append at `nextFreeSlot()`.
- **`display_number`**: 1-based index among _active_ (`is_active = 1`) puzzles. Soft-deleting a puzzle closes the gap. Cycle positions must always be derived from active slot indices, never slot arithmetic.

### 2. Timezone

Daily puzzle rotation strictly follows `Europe/Helsinki` midnight.

### 3. Production Runtime & Database Persistence

- Sanakenno runs on Google Cloud Run (`europe-north1`, `512Mi` RAM, `--cpu-boost`, `--max-instances 3`), deployed from `main` by [`.github/workflows/ci-web.yml`](.github/workflows/ci-web.yml), backed by managed **Turso (libSQL)** in `aws-eu-north-1` (`kysely-libsql`), with `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` injected via GCP Secret Manager.
- The admin opens only with Google. `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` and `ADMIN_GOOGLE_EMAIL` come from Secret Manager, and the redirect address from `BASE_URL`. If any is missing, nobody can sign in and the game still works. Staging has its own Google client.
- Same-repo pull requests deploy tagged preview revisions to `sanakenno-staging` (`APP_ENV=staging`, `--max-instances 1`) on ephemeral auto-seeded SQLite, without Turso or Resend secrets. A sticky PR comment links the preview, and closing the PR removes its tag. `https://staging.sanakenno.fi` shows the newest revision and is the only staging address where the admin login works, since Google accepts only registered addresses.
- The production Docker container runs compiled ESM JavaScript directly via `node packages/server/dist/index.js` (compiled from `@sanakenno/shared` and `@sanakenno/server`). Without `TURSO_DATABASE_URL`, the server uses `better-sqlite3` (`kysely-sqlite`), so local development, tests, and staging need no Turso account.
- Setting `MAINTENANCE_MODE=true` boots `createMaintenanceApp()` without opening any database (`200` on `/api/health`, `503` Finnish maintenance responses elsewhere).
- `SIGTERM` and `SIGINT` handlers in `packages/server/src/index.ts` close incoming HTTP traffic, run `PRAGMA wal_checkpoint(TRUNCATE)` on local SQLite, and destroy the Kysely pool cleanly before container termination.
- `GET /commit.txt` serves the stamped `./dist/commit.txt` SHA or `process.env.GIT_COMMIT` with `Cache-Control: no-store` for deployment parity verification.

### 4. Language Convention

- All user-facing UI strings: **Finnish**.
- All code, identifiers, comments, specs, and tests: **English**.

### 5. Hyphen Normalization & Kotus Lemma Invariant

- Both hyphenated and un-hyphenated forms (`aamu-uninen` and `aamuuninen`) resolve to the identical normalized SHA-256 hash in gameplay.
- Kotus dictionary links, `FoundWords`, `StatsModal` (`Pisin sana`), and revealed word lists in `PuzzleWordsModal` always use canonical hyphenated lemmas.
- Custom words (accepted via `word_decisions`, absent from Kotus) have no dictionary entry, so `FoundWords` and `PuzzleWordsModal` render them as plain text (`DictionaryWord`). They are derived at serve time from the in-memory Kotus wordlist (`filterCustomWords`): `GET /api/puzzle*` sends only `custom_word_hashes`, and plain-text `custom_words` appears only in `GET /api/puzzle/:number/words`.

### 6. Daily Streak Integrity & Milestone Separation

- **Milestones (`NoHintMilestone`):** Per-puzzle unassisted point markers (25%, 50%, 70%) on the progress bar.
- **Achievements (`ACHIEVEMENT_DEFINITIONS`):** Long-term player badges across 6 categories with 5 tiers each (Pronssi, Hopea, Kulta, Timantti, Mestari). `AnnouncementBanner` only announces unlocked achievement tiers (`achievement_unlocked`), letter-cleared callouts (`letter_cleared`), and 25%/50% unassisted milestones (`no_hint_milestone`)—never intermediate achievement progress nudges.
- **Streak ("Putki"):** Strictly measures consecutive calendar days in `Europe/Helsinki` on which the player solved at least one word (`words_found > 0`) in the active daily puzzle. Zero-word hint unlocks and archive plays never advance or create streaks.

### 7. Public CalVer Versioning (`YYYY.M.N`)

- **Single Source of Truth:** `packages/shared/src/version-history.json` drives `APP_VERSION`, `GET /api/health`, `SettingsModal`, and `VersionHistoryModal`. Workspace `package.json` files stay at `0.1.0`.
- **Scope, Daily Cap & Contiguity:** Unpadded CalVer `YYYY.M.N` aligned to `Europe/Helsinki` calendar months, contiguous `1..K` per month, **maximum one version per `Europe/Helsinki` calendar day** (strictly decreasing `YYYY-MM-DD` dates across newest-first entries), bumped for player-facing releases only (skip pure admin, infrastructure, refactor, test, or chore slices). When `version-history.json` already has an entry for today's `Europe/Helsinki` date, subsequent player-facing changes on that day are listed under that same version rather than incrementing `N`.
- **Finnish Copy Style:** 1–3 concise Finnish noun or participle phrases per player-facing slice (an optional `heading` line introduces them; up to 10 bullets per daily version when multiple slices ship on the same day; 2–8 words per bullet, no trailing periods, no internal or technical jargon — e.g., `"Arkiston parannuksia"`, `"Muutettu kursorin tyyliä"`).

### 8. Text Colour & Weight Hierarchy

- Readable content in the game uses `--color-text-primary` (or an accent, tier or status colour). Hierarchy comes from font weight: titles and values are bold or semibold, explanations and labels are regular.
- Grey text means inactive: unselected tabs, words the player missed, completed hint rows (green in `moni`), locked tiers and matrix columns, ranks never reached, days without a puzzle, `"Ei pelattu"`. In `moni` the puzzle number and the word lengths in the hint matrix are also grey (`--color-text-secondary`), because they only label. `--color-text-tertiary` keeps at least 4.5:1 contrast on the primary and secondary backgrounds in both themes.
- Each rank has a `--color-rank-<limit>` token for bars and dots (progress bar, rank button, rank list, `"Saavutetut tasot"`, the average in `StatsModal`, which takes the rank it would reach, and in `moni` also the days in the archive) and for the glow of the celebration card (Ällistyttävä and Täysi kenno), which has a border in the same color only in the one-accent palettes, never for text. The rank's name is shown next to it, with two exceptions: a day in the archive calendar has it in its accessible name and its panel, and the average shows only its percentage. Every rank has its own color in `moni`, and in a one-accent palette when `"Etenemispalkki tason värissä"` is on. Otherwise all of them have the progress color. The bar fades to the new color only when the player rises to a rank during play, not when a board is loaded.
- In every palette a cell of the hint matrix has the hint color behind its number, stronger the more words are left (`.matrix-cell`). `--matrix-shade` sets the lightest shade, and the strongest keeps the number at 4.5:1 contrast in every palette. When the lengths are open, a cell whose words are all found has a dot in `--color-success` (green in `moni`, the accent in the others), and a cell that never had words keeps a faint dot.
- The open rank list shows on the row of the next rank how many points are missing from it.
- Section headings in settings, version history, sync, statistics and achievements are 14px bold in normal case (`"Saavutetut tasot"` 12px). Counts in `StatsModal` and `AchievementsList` use Finnish grouping (`formatFinnishNumber`), and a percentage has a space before the sign.
- Messages below the typed word have the same colors in every palette: green when it went well, orange for a pangram, yellow (`notice`) for a word that is not in the dictionary or was already found, and red (`error`) for a word that breaks the rules. An already found word is highlighted in yellow in the row of recent words, which scrolls to it, and in the open list, as long as its message shows.
- Hint section labels are a bold title followed by a regular-weight explanation, with no separator character.
- In `moni` the center letter, the accept key, filled buttons, links, selections, counts and hints have the color of the rank on screen: `data-rank` on `<html>` picks the `--color-now-*` tokens in `rank-colors.css`. The color changes when the player rises to a rank and when another board loads. The honey yellow of the first rank has dark text on it, the others white. Pangrams (orange), found and done (green), messages, errors (red), medals and tiers keep their own colors.
- In `moni` grey steps (`--color-bg-secondary`, `--color-raised`, `--color-chip`, `--color-track`) separate cards, pills and buttons instead of outlines, so `--color-outline` is transparent there. The honeycomb, keys and bars have the same gradients and shadows as in the other palettes. The curator does not want a flat look.
- The settings offer `"Tason mukaan"` or `"Oma väri"`, with one row of swatches, for the color of each rank and `mono` (`"Hiili"`), only under `"Oma väri"`, which first brings back the last own color of this device. `"Etenemispalkki tason värissä"` shows there too and is off until switched on. `"Värilliset kuvakkeet"` works with every color and is on until switched off. The medals beside the bar follow the palette and not this switch. Both switches and the layout of the keys sync (Invariant #12). The last own color (`sanakenno_own_color`) stays on the device.
- An own color takes the tones of its rank from `rank-colors.css`: `fill` for the center letter, the accept key and bars, `button` for filled buttons and `text` for text, links and icons. The names of the palettes for screen readers are the names of the colors.
- `"Pelipainikkeet"` in the settings puts the game keys `"Kennon alla"` (the default), `"Kennon vieressä"` or `"Sanan vieressä"`. In every layout a key acts on press, a mouse press does not move focus, holding `"Poista"` for 400 ms clears the word, and every key but `"Jaa"` is disabled when all words are found. `"Kennon vieressä"` also has `"Palauta viimeisin sana"`, which puts the last submitted word back, accepted or not. The word is forgotten when another board loads. With `"Sanan vieressä"` the share key is above the found words.

### 9. Local Progress Across Open Tabs

- Every tab writes the same `sanakenno_state_<slot>`, so a save merges with what is stored: words and hints are a union, and the larger elapsed time wins. A tab picks up another tab's words and hints on a `storage` event, when it becomes visible, and before it checks a submitted word. A stored word joins the board only after its hash is found in `word_hashes`.
- Deleting local progress wins over every open tab: it writes a new `sanakenno_progress_cleared_at`, and a tab whose board or sync queue belongs to an older value empties it before saving, scoring or sending. A missing slot key alone does not mean deleted.

### 10. Player Identity Across Devices

- A device holds a session token (90 idle days) and a sign-in key without expiry. When the session has expired, the key signs the device back in to the same player. A new player is created only when the server refuses the key or the device has none.
- "Poista muut laitteet" changes the key. Every other device then keeps its local progress and continues as a player of its own, like after "Irrota tämä laite".

### 11. Default Palette & `themeChosen`

- `moni` is the default palette (`DEFAULT_THEME_ID`). A `hehku` without the `themeChosen` mark counts as not chosen, because app versions without the mark store and sync `hehku` for players who never picked a color. `resolveThemeId` shows `moni` in its place each time the palette is read, and never rewrites the stored or synced value.
- Picking any palette stores the mark (`sanakenno_theme_chosen`) and the time of the pick (`sanakenno_theme_chosen_at`, synced as `themeChosenAt`), and syncs them with the palette. Preferences sent for another reason leave the palette out while the player has not picked one, and never change its time.
- The server and the web app merge palettes with `mergePalette`: the one picked last wins, not the one saved last, but a missing palette replaces nothing, and an unmarked `hehku` replaces neither `moni` nor a chosen `hehku`. A palette saved without a time counts as picked when it was saved, unless it repeats the one already known. A device that ends up with a palette the server lacks sends it back.

### 12. Synced Display Settings

- `preferences.display` holds the key layout, color icons and the rank bar switch, each as `{ value, chosenAt }` and only once the player has touched it. The defaults are `"Kennon alla"`, icons in color and the switch off, and they are never sent.
- The server and the web app merge them with `mergeDisplaySettings`: for each setting the latest `chosenAt` wins, whichever save is newer. A save without `display` removes nothing. A device that has a choice the server lacks sends it.
- On the device the values are in `sanakenno_control_layout`, `sanakenno_color_icons` and `sanakenno_rank_bar`, and their times in `sanakenno_display_chosen_at`. A value without a time loses to any with one.
- Changing one leaves the time of the other preferences (`sanakenno_preferences_updated_at`) alone, so it never sends an old light or dark mode over a newer one.

### 13. Daily Pikakenno

- `quick_games` holds one game for each `Europe/Helsinki` date, independent of the main rotation. The calendar starts on the first day it is asked for, and missing days are filled up to 30 days ahead when today's game is missing or the admin opens the calendar, and up to 60 when the admin asks for more. A game's number is its day counted from the first one.
- A drawn game has 20–45 words, at least one with every letter, at most two letters in common with that day's Sanakenno, and letters that no other day has while unused ones are found. The curator can save an unusual game after a confirmation.
- The first request of a day stores the day's words in `computed_data`. Before that they follow the shared blocked and accepted words. Only days after today can be changed, and they are never sent to players.
- A game has five letters and uses the wordlist of the daily game without bonus words. The clock starts at one minute, a word adds 5 seconds and a word with every letter 15. Points follow `scoreWord`, and `quickRankForScore` gives Sanakenno's rank names at percentages of its own. There are no hints.
- The clock runs only while the player can see the letters. It stops, and the letters are covered, when the page is hidden, the window loses focus or a modal is open. A closed page continues later with the time that was left.
- Only the first try of a day counts. It is kept as a `QuickDay` in `sanakenno_quick_<date>`, and `mergeQuickDays` picks one of two copies: a finished try beats an unfinished one, the one finished first beats a later one, and of two unfinished ones the longer wins. Replays change neither it nor the share text, and a tab that is behind goes on from the longer try. The result of a game that has just ended stays on screen past midnight until the player opens the new game.
- `/pikakenno` and `/pika` serve the app, which shows `/pikakenno` in the address bar, and redirect to `/` while Pikakenno is closed. The top bars of the games link to each other while it is open. Opening Pikakenno saves the time played on the daily board, and nothing else in Sanakenno's progress, telemetry or sync changes.
- Pikakenno is free for everyone. `isQuickGameOpen` opens it when `APP_ENV=staging` or `QUICK_GAME_OPEN=true`, which `pnpm run dev` sets, so it is closed in production.

### 14. Supporter Features

- `isSupporterUnlocked` opens them when `APP_ENV=staging` or `SUPPORTER_PREVIEW=true`, which `pnpm run dev` sets. There is nothing to buy, so they are locked in production, and a player without them sees no trace of them.
- **Bonus words** (`decision = 'bonus'` in `word_decisions`) are words that the curator has accepted only for supporters. They are not in `computed_data`, so they apply to frozen and archived puzzles at once and never change the score, rank, maximum, hints, statistics, streak, achievements, sync or share text of a puzzle. A word that a puzzle already has is not its bonus word, and blocking a word removes the decision.
- The points of bonus words follow `scoreWord` and are shown separately. Found ones stay on the device in `sanakenno_bonus_<slot>`, and deleting local progress deletes them. When all words of the puzzle are found, the keys are disabled for bonus words too.
- The API sends only hashes of bonus words, and none for a future puzzle. Bonus words are never committed to this public repository.