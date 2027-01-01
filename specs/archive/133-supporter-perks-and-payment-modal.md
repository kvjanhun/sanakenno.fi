# Spec 133: Supporter Perks, Payment Foundation, Theme Lock & Support Modal

Status: shipped
Branch: spec/133-supporter-perks
Execution: isolated

## 1. Objective

Enable the supporter perk system end-to-end on a single draft PR branch: persist permanent one-time supporter entitlements per player behind a pluggable payment-provider abstraction (with a staging/dev demo provider until live credentials are added), update the theme lock so `"Pelin mukaan"` and `"Hiili"` stay free while a hint button opens a new Supporter modal, enable Extra Words (`Lisäsanat`) and Pikakenno Archive for paying players, and add a Support modal linking to `https://erez.ac/contact`.

Follow-up refinement runs on this same branch via two dedicated `autonomous-loop` passes: Loop 1 on the Supporter/Payment modal & locked-theme experience, and Loop 2 on Extra Words (`Lisäsanat`).

## 2. Invariants & Non-Goals

- **Free vs. supporter themes:** When themes are locked for a non-supporter, both `"Pelin mukaan"` (`moni`) and `"Hiili"` (`mono`) remain selectable, persisted, and synced (along with light/dark mode, key layouts, hand, color icons, and `"Etenemispalkki tason värissä"` when `"Hiili"` is active). The other 8 own-color palettes stay supporter-only.
- **Stored choice preservation:** Locking never overwrites a previously chosen paid palette in `localStorage` or on the server; unlocking immediately restores it (including a palette synced from another device while locked). Explicitly picking `"Hiili"` or `"Pelin mukaan"` while locked saves that choice normally.
- **Per-player entitlement & pairing safety:** Supporter access is granted permanently per `player_id` (`players.supporter_since`) for one-time payment. Pairing devices (`POST /api/player/auth/transfer/use`) must never drop a supporter unlock: if the linking device's existing session belongs to a supporter and the target player is not yet one, carry `supporter_since` over inside the transfer transaction.
- **Production payment safety:** The built-in `DemoPaymentProvider` (`PAYMENT_PROVIDER=demo`) is strictly restricted to non-production / `APP_ENV=staging` environments and is hard-refused in production (`NODE_ENV=production && APP_ENV !== 'staging'`). Until a live provider (e.g. Polar or Stripe) is configured, production returns `checkout_available: false` and never allows unverified unlocks.
- **Theme lock activation:** `themes_locked` is `true` for non-supporters whenever `THEME_LOCK=true` OR a checkout provider is enabled (`PAYMENT_PROVIDER` is configured and `THEME_LOCK !== 'false'`), and always `false` for supporters (`players.supporter_since !== null` or `SUPPORTER_PREVIEW=true`). In `.github/workflows/ci-web.yml`, `sanakenno-staging` sets `THEME_LOCK=true,PAYMENT_PROVIDER=demo` so every PR preview exercises the full locked → checkout → unlocked journey without affecting production.
- **Supporter perks included:** Extra color themes (8 rank-color palettes), Extra Words (`Lisäsanat`) in both Sanakenno and Pikakenno (with sync & achievements), and Pikakenno Archive. All existing `PROJECT_MAP.md` §14 bonus-word invariants hold (hashes only, never committed to repo, zero effect on regular score/rank/hints/streak/share text).
- **Language & tone:** All player-facing UI strings in Finnish; warm supporter framing (`"Tue Sanakennoa"` / `"Tukijaedut"`, avoiding harsh paywall tone and avoiding pure counter-benefit-free *"lahjoitus"* framing). Code, identifiers, comments, and tests in English.
- **Out of scope:** Wiring live Polar/Stripe API keys or production webhooks (plugged into `PaymentProvider` in a follow-up commit once the provider account is chosen), recurring subscriptions, custom in-app support messaging/ticketing, and deep Extra Words UX redesign (handled in Loop 2).

## 3. Contract & Architecture

- **Database & Migrations (`@sanakenno/server`):**
  - Migration `0021-player-supporter` in `packages/server/src/db/async-migrations.ts` (plus matching types in `packages/server/src/db/schema.ts` and `BASELINE_STATEMENTS` in `packages/server/src/db/baseline-sql.ts`):
    - Add `supporter_since TEXT DEFAULT NULL` to `players`.
    - Create `player_payments` (`id TEXT PRIMARY KEY`, `player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE`, `provider TEXT NOT NULL`, `provider_payment_id TEXT NOT NULL`, `amount_cents INTEGER DEFAULT NULL`, `currency TEXT DEFAULT NULL`, `status TEXT NOT NULL CHECK (status IN ('completed', 'refunded'))`, `created_at TEXT NOT NULL DEFAULT (datetime('now'))`, `UNIQUE (provider, provider_payment_id)`) with an index on `player_id`.
- **Shared Schemas (`@sanakenno/shared`):**
  - Extend `SupporterStatusResponseSchema` in `packages/shared/src/schemas/supporter.ts` with `checkout_available: z.boolean()` and optional `supporter_since: z.string().nullable().optional()`.
  - Add `SupporterCheckoutRequestSchema` (optional `amount_cents`, `return_path` allowlisted to `/` or `/pikakenno`), `SupporterCheckoutResponseSchema` (`checkout_url`, optional `demo_token`), and `SupporterDemoCompleteSchema` (`token`).
- **Kysely Queries & Payment Abstraction (`@sanakenno/server`):**
  - `packages/server/src/features/supporter/supporter.queries.ts`: `getPlayerSupporterSince(db, playerId)`, `recordSupporterPayment(trx, event)` (idempotent upsert on `(provider, provider_payment_id)`; sets `players.supporter_since = COALESCE(supporter_since, datetime('now'))` on `'completed'`, clears `supporter_since` on `'refunded'` only if no other `'completed'` payment exists for `player_id`), and `carryOverSupporterOnTransfer(trx, fromPlayerId, toPlayerId)`.
  - `packages/server/src/features/supporter/payment-provider.ts`: `PaymentProvider` interface (`name`, `enabled`, `createCheckoutSession`, `verifyAndParseWebhook`), `NullPaymentProvider`, and staging/dev-only `DemoPaymentProvider` (HMAC-signed short-lived token using an ephemeral per-process secret, hard-disabled in production).
  - `packages/server/src/features/supporter/supporter-access.ts`: `resolveSupporterAccess(db, c)` checking `SUPPORTER_PREVIEW=true` OR authenticated player's `players.supporter_since`, plus `areThemesLocked(unlocked, env)`.
  - Update `packages/server/src/features/player-auth/player-auth.middleware.ts`: add `extractOptionalPlayer(db, c)` helper (returns `PlayerSessionData | null` without failing on missing/expired token).
  - Update `packages/server/src/features/player-auth/player-auth.routes.ts`: preserve `supporter_since` when transferring/pairing an already-supporter session into a non-supporter target player.
- **Hono RPC Routes (`@sanakenno/server`):**
  - `GET /api/supporter`: optional player Bearer auth → returns `{ unlocked, quick_game, themes_locked, checkout_available, supporter_since }`.
  - `POST /api/supporter/checkout`: `requirePlayerAuth` + sliding-window rate limiter → calls active `PaymentProvider.createCheckoutSession` (returns `503` if provider is `'none'`).
  - `POST /api/supporter/webhook/:provider`: reads raw body, verifies via active `PaymentProvider.verifyAndParseWebhook`, commits idempotent entitlement via `runImmediateTransactionWithRetry`.
  - `POST /api/supporter/demo-complete`: `requirePlayerAuth`, active **only** when `DemoPaymentProvider` is enabled (returns `404` otherwise); validates demo token bound to `playerId` and grants permanent supporter status via `recordSupporterPayment`.
  - Update `GET /api/supporter/bonus-words/:number`, `GET /api/supporter/quick-bonus-words/:number`, `GET /api/quick-game` (earlier dates), and `POST /api/player/sync/extra-words` to check per-player supporter entitlement (`resolveSupporterAccess`).
- **Frontend Slice (`@sanakenno/web`):**
  - `packages/web/src/api/client.ts`: pass `optionalAuthHeaders()` on `fetchSupporterStatus`, `fetchBonusWords`, and `fetchQuickGame`; add `postSupporterCheckout` and `postSupporterDemoComplete`.
  - `packages/web/src/features/supporter/useSupporterStatus.ts`: key/invalidate query on auth `playerId` & `syncRevision`; export `useSupporterInfo()` (`unlocked`, `checkoutAvailable`, `supporterSince`, `refreshSupporterStatus`). Handle `?supporter=success` return parameter by refreshing supporter status, cleaning the URL, and opening `SupporterModal`.
  - `packages/web/src/features/theme/usePaletteStore.ts`: allow `FREE_THEME_IDS` (`'moni'`, `'mono'`) while `locked === true`; map locked paid palettes to `'moni'` on display without modifying stored/synced choice.
  - `packages/web/src/features/theme/ThemeSelector.tsx`: when `locked === true`, render `"Pelin mukaan"` (`moni`) and `"Hiili"` (`mono`) radio options plus a visible hint button (`"Lisää värejä"` with color dots / lock hint) that calls `onOpenSupporter`.
  - `packages/web/src/features/supporter/SupporterModal.tsx`: new player modal (`ModalShell` + `SideBySide`) presenting the three supporter perks (custom colors, `Lisäsanat`, Pikakenno Archive), warm supporter copy, one-time unlock CTA (initializes player account first via `ensurePlayerInitialized`), staging demo confirmation step when `demo_token` is returned, `"Tulossa pian"` state when `checkout_available === false`, already-supporter thank-you state, offline guard, plus links to `SyncModal` and `SupportModal`.
  - `packages/web/src/features/modals/SupportModal.tsx`: new support modal (`ModalShell`) with brief help guidance (sync/recovery note, bug & word-suggestion pointers, `APP_VERSION`), quick link to `SyncModal`, and prominent external link to `https://erez.ac/contact`.
  - `packages/web/src/features/modals/SettingsModal.tsx`, `packages/web/src/features/gameplay/SharedModals.tsx`, `packages/web/src/features/gameplay/useUiStore.ts`: wire `showSupporter` and `showSupport`, add `"Tue Sanakennoa"` and `"Tuki ja palaute"` entries in `SettingsModal`, and pass `onOpenSupporter` into `ColorChoices`.
  - `packages/web/src/features/modals/PrivacySection.tsx`: update wording if needed (remove/soften `"voittoa tavoittelematon"` when payments are introduced — confirm phrasing with curator).
  - `scripts/screenshot-target-list.ts` & `scripts/screenshot-supporter-steps.ts`: add screenshot targets for locked Settings, `SupporterModal` (locked + unlocked states), and `SupportModal` at 390px and 1280px.
- **CI / Staging (`.github/workflows/ci-web.yml`):**
  - Add `THEME_LOCK=true,PAYMENT_PROVIDER=demo` to `sanakenno-staging` env vars only (leave production `sanakenno` deploy untouched until a live payment provider is configured).
- **Version History (`packages/shared/src/version-history.json`):** `Skip (draft PR foundation — Finnish release bullets to be finalized with curator before merging to main)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **Integration (`tests/integration/supporter-entitlement.test.ts` & `tests/integration/bonus-words.test.ts`):**
  - Migration `0021` adds `players.supporter_since` and `player_payments` cleanly on existing DBs.
  - Unauthenticated / non-supporter players get `unlocked: false` and `403` on bonus words, extra-words sync, and past Pikakenno archive days; authenticated supporter players get `unlocked: true`, `themes_locked: false`, and `200` on all three without `SUPPORTER_PREVIEW=true`.
  - Webhook handler rejects invalid signatures, grants permanent `supporter_since` on valid `'completed'` event, is idempotent on duplicate `(provider, provider_payment_id)`, and revokes on `'refunded'` when no other completed payment exists.
  - `DemoPaymentProvider` completes end-to-end checkout in staging/test and is strictly refused when `NODE_ENV=production` and `APP_ENV !== 'staging'`.
  - Pairing via `POST /api/player/auth/transfer/use` preserves supporter entitlement in both directions (non-supporter linking to supporter, and supporter linking to non-supporter).
- [x] **UI Interaction (`tests/unit/theme-lock-time-color.test.tsx`, `tests/unit/supporter-modal.test.tsx`):**
  - When `themes_locked: true`, both `"Pelin mukaan"` (`moni`) and `"Hiili"` (`mono`) are selectable and persist offline; `"Etenemispalkki tason värissä"` works with `"Hiili"`; a stored paid color (`meri`) displays as `moni` while locked without overwriting storage/sync and restores upon unlock.
  - Clicking the locked other-colors hint button in `SettingsModal` opens `SupporterModal`.
  - `SupporterModal` renders perks, handles `checkout_available: false`, runs demo/checkout unlock flow (calling `ensurePlayerInitialized` first and refreshing supporter status), shows already-supporter state, and opens `SyncModal` / `SupportModal`.
  - `SupportModal` opens from both `SettingsModal` and `SupporterModal` and links to `https://erez.ac/contact`.
- [x] **Docs Parity (`tests/integration/docs-parity.test.ts`):** passes after updating `PROJECT_MAP.md`.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot settings supporter support`):** inspect locked Settings (`"Pelin mukaan"` + `"Hiili"` + `"Lisää värejä"`), `SupporterModal`, and `SupportModal` at 390px and 1280px (light & dark, plus phone landscape).
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%.
