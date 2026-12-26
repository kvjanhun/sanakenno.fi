# Spec 82: Hosting Docs Ownership & Version Backfill

Status: shipped
Branch: spec/82-hosting-docs-ownership-and-version-backfill (delivered in the shared batch PR from `batch/docs-and-dictionary-links`)
Execution: sequential
Depends on: Spec 81

## 1. Objective

Make the docs name the database each environment really uses, give the hosting details one home, and give the player-facing changes of pull request #2 their own version. Requested directly by the curator on 2026-12-26.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - **Documentation single-ownership (`AGENTS.md` §4):** `PROJECT_MAP.md` §3 is the home of hosting details. `README.md` summarizes them in one paragraph and links there.
  - **CalVer (`PROJECT_MAP.md` Invariant #7):** One version per `Europe/Helsinki` calendar day, contiguous within the month, with strictly decreasing dates.
- **Explicit Non-Goals:**
  - Code, workflow or infrastructure changes.
  - Confirming the Turso region `aws-eu-north-1`, which only the docs state.

## 3. Contract & Architecture

- **`AGENTS.md` §2:** The database row names Turso (libSQL) in production and SQLite (`better-sqlite3`) elsewhere.
- **`PROJECT_MAP.md` §3:** Adds the deploy workflow, the staging previews and the SQLite fallback without `TURSO_DATABASE_URL`.
- **`README.md`:** The Production Deployment section is a short summary with a link.
- **Version History (`packages/shared/src/version-history.json`):** Backfill for pull request #2, merged on 2026-12-25 with its version note skipped. It becomes `2026.12.6`, and the entry for specs 77–81 (2026-12-26) becomes `2026.12.7`. The curator's final notes replace the bullets named in specs 77–81. Player-facing (Finnish bullets):
  - `2026.12.7`: `"Selkeytetty peliohjeita"`, `"Parannettu tekstien värejä ja tyylejä"`
  - `2026.12.6`: `'Parannettu arkiston "Näytä vastaukset"-näkymää'`, `"Yhtenäistetty ulkoasua"`

## 4. Acceptance Criteria & Verification

No new tests: `tests/unit/version-history.test.ts` already validates the bundled entries, and `tests/architecture.test.ts` checks the docs.

### Visual & Mechanical Gate

- [x] **Visual Inspection (`pnpm run screenshot version-history`):** Both entries inspected at 390px and 1280px.
- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%.
