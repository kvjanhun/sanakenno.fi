# Sanakenno 2.0 — Agent-First Operating Rules

## 1. Operating Model: Spec → Continuous Execute & Critic → Curate

This repository is operated **agent-first**. You (the agent) work autonomously inside mechanical guardrails and execute **all** `approved` specs in [`specs/00-backlog.md`](specs/00-backlog.md) back-to-back before returning to the human curator.

### The 6 Laws

1. **No Code Without an Approved Spec (Except Small Changes):**
   - **Needs a spec (or an approved loop Frame, below), whatever the size:** anything touching sync, scoring, login or sessions, the database (schema or queries), API contracts, dependencies, deployment, or a `PROJECT_MAP.md` invariant. So does any new feature. It starts as a spec file in [`specs/`](specs/00-backlog.md) with `Status: approved`.
   - **Small Change Path (no spec, backlog row or critic audit):** wording, visual tweaks, docs, and contained fixes whose right result is obvious. The curator's request is the approval.
     - Work on a `small/<slug>` branch from `origin/main`. Related small changes may share it, one commit each.
     - Run `pnpm run check:agent`, inspect screenshots when UI changed (Law 6), and add a regression test when fixing a bug in logic.
     - Open a PR whose description says in 2–4 lines what changed, why, where to look on staging, and which screenshots you inspected. The curator's look at staging is the review, and those lines replace the Curation Brief.
     - Keep the docs true (§4), and put the same 2–4 lines in the commit message, since no spec records the reason.
     - Leave `version-history.json` alone unless the curator asked for or approved a bullet. Suggest one when players would notice the change.
     - If the change turns out to need a spec, or the right result is unclear, stop and say so.
   - If a spec is `draft` or underspecified, refine it first (use `/grill-me` or the `spec-next` skill) and stop for sign-off.
   - **Frame-Authorized Exception (`autonomous-loop`):** When the user explicitly invokes the `autonomous-loop` skill with a Frame, approving that Frame substitutes for per-round spec sign-off only while every accepted round passes the independent `@skeptic` evidence gate, per-round `pnpm run check:round` + targeted tests, visual verification (when UI/CSS is touched), and independent `@verifier` (`critic-audit`), followed by full `pnpm run check:agent` before delivery — landing strictly in a **draft PR** on a feature branch (never `main`).
2. **Scoped Execution (Targeted `isolated` vs. Sequential Approved Queue):**
   - **Targeted / `isolated` spec:** When asked to execute a specific spec (or one marked `Execution: isolated`), check out its unique `Branch: spec/NN-<slug>` from `origin/main` and implement **only** that spec—do not absorb other `approved` specs from `specs/00-backlog.md`.
   - **Sequential queue:** When asked to execute the approved queue, execute sequential `approved` specs continuously back-to-back on one queue branch (`spec/NN-<slug>` or `spec/NN-MM-queue`, one atomic commit per spec) without pausing for human approval between slices, stopping only when every queued `approved` spec reaches `shipped` or an unresolvable product/UX contradiction forces a human decision.
   - **Fresh session per unit:** Start each loop run in its own session, and move a large fix that turns up along the way to another one. Every step rereads the whole conversation, and a large fix must not hold up small ones.
3. **Mechanical Gate Per Slice (`pnpm run check:agent`):**
   - No slice may be committed as `shipped` or merged via PR until `pnpm run check:agent` passes 100% (TypeScript across Kysely + Hono RPC + React, ESLint/Prettier, `tests/architecture.test.ts`, Vitest unit/integration, and production build).
   - Settle version bullets and how the work splits into PRs with the curator **before** the final `check:agent`, since changing either afterwards costs another full run. In an unattended run, follow the spec or Frame and put suggestions in the brief.
   - Never push directly to `main` (pushes to `main` auto-deploy to production Cloud Run). Ship on a feature or queue branch via `gh pr create` (or leave the branch ready locally with the exact `git push` command if remote push/`gh` is unavailable or local-only was requested).
4. **Independent Critic Audit Per Slice (`critic-audit`):**
   - Before finalizing any spec slice or loop round as `shipped` on its branch, invoke a read-only subagent using the `critic-audit` skill to verify the diff against the spec, check for scope creep, and confirm new or updated tests honestly prove the spec's behavioral criteria (without mocking away what is being tested or asserting static styling/types). Self-heal any blocker findings before committing and advancing. Small loop fixes share one round and one audit; a fix touching sync or saved progress always gets its own.
5. **The 1-Screen Curation Brief (<25 lines) at Run Completion:**
   - Never dump long logs or 1,000-line essays after an autonomous run.
   - Once the target spec, queue or loop finishes, present a single **Curation Brief** in **under 25 lines**:
     - **Changes & Why (3–5 bullets):** Only non-obvious architectural or domain choices.
     - **Blast Radius:** Shipped specs, feature slices, DB tables, and RPC endpoints.
     - **Version:** Resulting `APP_VERSION` — `<old> → <new> ("<bullet 1>", ...)` on a new release day, `<current> (same-day update: "<bullet 1>", ...)` when listing changes under today's existing version, or `<current> (unchanged — internal/admin slice)`.
     - **Proof:** Total test counts + key E2E/integration proofs.
     - **Preview / PR:** GitHub PR link (plus active `http://localhost:5173` Remote Preview link when started for UI slices; local `gh pr checkout` is optional).
     - **Action Required (Manual Ops):** Exact copy-paste commands/checklist whenever any shipped spec includes manual GCP, DNS, Secret Manager, or external steps (omit when none).
     - **Curator Prompt:** Any final UX/product judgment call.
6. **Mandatory Agent Visual Verification for UI Changes:**
   - Whenever a slice touches `.tsx` files, CSS stylesheets, or Tailwind tokens, the agent MUST run `pnpm run screenshot` (passing area/modal filters such as `pnpm run screenshot settings sync` when specific modals or panels are modified) and visually inspect the output with a file viewer.
   - For UI slices in Remote mode, start `pnpm run dev` as a background daemon after checks pass so the curator can preview `http://localhost:5173` directly without pulling locally.
   - The Curation Brief must include confirmation that mobile (390px) and desktop (1280px) screenshots of the affected views were inspected.

---

## 2. Tech Stack & Architectural Boundaries

Enforced mechanically by [`tests/architecture.test.ts`](tests/architecture.test.ts):

| Layer         | Tech                                            | Mechanical Rule                                                                            |
| ------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Shared domain | `@sanakenno/shared` (Zod + pure TS)             | Pure functions & shared schemas only. Zero I/O or framework imports.                       |
| Database      | **Kysely** on Turso (libSQL) in production, SQLite (`better-sqlite3`) elsewhere | All SQL lives in `*.queries.ts` modules using typed Kysely queries.                        |
| API Server    | **Hono** + **Hono RPC** (`hc<AppType>`)         | Route files (`*.routes.ts`) validate via Zod and call `*.queries.ts`; never raw SQL.       |
| Web Frontend  | **React 19** + **TanStack Query** + **Zustand** | Never call `fetch()` directly in components/stores; always go through `src/api/client.ts`. |
| Styling       | **Tailwind CSS 4** + CSS custom properties      | Use `var(--color-*)` design tokens; never hardcode hex colours in `.tsx` files.            |
| File cohesion | Vertical feature slices                         | Keep files focused by responsibility; files >500 lines fail the architecture check.        |

---

## 3. Commands

```sh
pnpm run check:agent     # Full mechanical gate: typecheck + lint + test:arch + test:unit + build
pnpm run check:round     # Fast per-round gate: format + typecheck + lint + test:arch (pair with targeted vitest run)
pnpm run test:arch       # Run architectural fitness tests only
pnpm run test:unit       # Run Vitest unit + in-memory SQLite integration tests
pnpm run screenshot      # Capture baseline desktop (1280px) & mobile (390px) screenshots (pass area/modal filters e.g. `settings sync` or `all`, and `--palette=moni` for another palette)
pnpm run db:seed         # Seed local development SQLite database
pnpm run dev             # Start local Hono API (:3001) + Vite web (:5173)
```

---

## 4. Documentation Single-Ownership

Every fact lives in **one** file:

- **How to work here (rules, commands, agent workflow):** `AGENTS.md` (`CLAUDE.md` and `GEMINI.md` are symlinks to `AGENTS.md`).
- **How to run each kind of task:** `.agents/skills/*/SKILL.md`, shared by every tool (`.claude/skills/*` are symlinks). Mechanics that only one tool has live in `.claude/rules/claude-code.md` (Claude Code) and `.agents/skills/autonomous-loop/harness/` (loop workers per tool).
- **What exists now (structure, data flows, domain invariants):** [`PROJECT_MAP.md`](PROJECT_MAP.md).
- **What is planned or in progress:** [`specs/00-backlog.md`](specs/00-backlog.md) and individual `specs/NN-*.md` files.
- **Historical slice archive (`specs/archive/`):** Immutable point-in-time records of shipped slices. **Newer specs and `main` always win**, so a difference between an archived spec and the code is expected, not a finding—never audit current code against `specs/archive/*` or re-implement behavior from an archived spec that was superseded by a later spec or commit. Update [`PROJECT_MAP.md`](PROJECT_MAP.md) whenever a domain or UX invariant changes.
- **Public intro & quickstart:** [`README.md`](README.md).

**Every change keeps the docs true, small changes included.** Before committing, search `PROJECT_MAP.md` for the features, files, endpoints and behaviour you touched, reread those lines, and correct them in the same commit. If you find a line that was already wrong, fix it too or report it. `tests/integration/docs-parity.test.ts` catches missing or renamed files, features, components, tables, scripts, links and public endpoints. It does not notice a new admin endpoint, a changed HTTP method, or a description of behaviour that is wrong, so those are on you.

Docs state what is true _now_—never write changelog prose ("used to", "previously", "was moved") in documentation.
