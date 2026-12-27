---
name: autonomous-loop
description: Run a bounded, Frame-Authorized multi-agent improvement loop (1-shot scout & skeptic, small fixes batched into rounds, ephemeral per-round builder & verifier) that delivers vetted rounds in a single draft PR. Use when the curator gives a Frame (Lens, Red lines, Budget) or asks for an autonomous loop. Do not use for normal approved backlog spec execution (use execute-spec instead).
---

# Autonomous Multi-Agent Feedback Loop

Use this skill when the curator provides a **Frame** and wants an autonomous, evidence-gated loop (*"discover → vet → build → verify → repeat"*) delivering vetted improvements in a single **draft PR** (never `main`) with minimal token churn and zero compounding cross-round context bloat.

**This file is the protocol. How to spawn, brief, model and end workers differs per tool, so read your harness file before Phase A:**

- Antigravity: [`harness/antigravity.md`](harness/antigravity.md)
- Claude Code: [`harness/claude-code.md`](harness/claude-code.md)

> **Tip:** Start the prompt with `/goal` so the loop keeps running across all rounds without yielding early. The `write-goal` skill turns a rough idea into a ready-to-paste `/goal` command.

## 1. Frame Intake (Defaults Applied When Omitted)

Parse the user's Frame before starting any edits:

1. **Lens (required):** Target focus area (e.g. mobile UX, keyboard/a11y, sync edge cases, query performance). If missing, ask once and stop.
2. **Red lines:** Files, schemas, dependencies, or invariants that must not change (default: preserve all `PROJECT_MAP.md` invariants, no DB migrations, no new dependencies).
3. **Budget:** Default `max_rounds: 3`, where a round is one batch of small fixes or one risky fix (Phase B), and early-stop if `scout` emits `NO_FINDINGS` or `skeptic` approves `0` candidates (or after **2 consecutive rejections** in iterative follow-ups).
4. **Candidates (optional):** A draft PR whose **Approved, Not Done** list this run continues. Copy that list into the ledger, skip Phase A and start at Phase B.
5. **Done when (optional):** A measurable end state with the command that proves it (e.g. "`pnpm run test:coverage` reports ≥90% lines for `packages/shared`"). Measure it before Phase A and after every accepted round, stop as soon as it holds, and report the last measurement if the Budget runs out first.
6. **Models:** Default `balanced` (explicitly Frame-authorized per-role tiering in the harness file; override with `Models: inherit` or custom per-role model names).
7. **Version History:** Default `Skip` (leave `packages/shared/src/version-history.json` untouched). If the Frame explicitly authorizes player-facing Finnish bullets, check `TZ=Europe/Helsinki date +%Y-%m-%d` and follow `PROJECT_MAP.md` Invariant #7 (max one version per Finnish calendar day, up to 10 bullets).
8. **Delivery:** From a clean working tree, create branch `loop/<YYYY-MM-DD>-<slug>` from `origin/main` (using `TZ=Europe/Helsinki date +%Y-%m-%d`), push, and open a **draft PR**. Never push to `main` or auto-merge.

## 2. Model Floor & Escalation

- **Hard Floor (Anti-Backsplash):** Never route any loop role to an ultra-light or low-effort model. Token efficiency comes from eliminating idle turns, zero-carryover ephemeral workers, targeted reads, and image discipline — never from weak models that cause rework.
- **`balanced`:** `skeptic` always runs on the coordinator's frontier model — a single high-leverage pass that catches subtle invariants and edge cases before implementation. The other roles follow the harness file.
- **Automatic Self-Heal Escalation:** If `verifier-r<k>` returns `VERDICT: NEEDS_WORK` on attempt 1 for a non-trivial logic or architectural defect (or a worker hits quota), run the self-heal turn on the frontier model so rework converges immediately.

## 3. Zero-Carryover, Purpose-Only Protocol

Workers are **strictly lazy and single-purpose**, share one working tree, and write sequentially — never parallel edits:

- **Zero Idle Spawns & Zero "Ready" Handshakes:** Never pre-spawn all workers up front or ask workers to acknowledge that they are ready. Every spawn brief immediately assigns that worker's concrete task.
- **Tried/Rejected Ledger:** The coordinator records every accepted, rejected and reverted item with its reason.
- **Upfront Dev Daemon for UI Lenses (Step 0):** When the Frame's Lens may touch UI/CSS, create the loop branch, start `pnpm run dev` in the background immediately, and capture baseline screenshots (`pnpm run screenshot <relevant-areas>` or `all`). `scripts/screenshot.ts` automatically reuses `:3001` and `:5173` in `<50ms` for every round.

### Phase A — 1-Shot Discovery (`scout`)

1. Spawn `scout` once with the Frame and Lens.
2. `scout` searches the whole Lens once. It inspects source files and **only the Lens-relevant baseline screenshots** in `.screenshots/` (avoiding redundant dark/light/bottom duplicates unless needed), and returns a single ranked list of up to 12 concrete, evidence-backed candidates (each citing exact file paths, line numbers, observable defect, and suggested target test file) — or `NO_FINDINGS`. A difference between an archived spec and the code is not a defect.
3. End `scout` immediately so its baseline image context never persists, and never search again in the same run. If `NO_FINDINGS`, exit the loop immediately (**0 other workers spawned**).

### Phase B — 1-Shot Architectural Vetting (`skeptic`)

1. Spawn `skeptic` once with the candidate list.
2. `skeptic` is **code/CSS-first** — open a baseline PNG only when a visual claim cannot be verified from source/tokens. In a single pass, `skeptic` challenges every candidate against Red lines, `PROJECT_MAP.md` invariants, the 500-line ceiling, and the evidence bar, returning:
   - **`APPROVE`** for every candidate that holds up, with the corrected fix where the proposed one is wrong, plus concrete scope, file list, invariant guardrails, and target screenshot areas.
   - **Rounds**, best value first: small fixes batched up to 5 per round, preferably in the same area. A fix that touches sync or saved progress, or is too large to review alongside others, is a round of its own.
   - **`REJECT (<reason>)`** for any weak, speculative, out-of-scope, or redundant item.
3. End `skeptic` immediately and record all verdicts in the ledger. Rounds beyond `max_rounds` stay there as **Approved, Not Done**. If `0` candidates are approved, exit immediately (**0 `builder`/`verifier` workers spawned**).

### Phase C — Ephemeral Per-Round Execution (`builder-r<k>` & `verifier-r<k>`)

For each round `k = 1, 2, …`, up to `max_rounds`:

1. **Spawn a fresh `builder-r<k>`** with a concise brief for that one round. Instruct it to:
   - Use **targeted reads only** — open only the exact files cited by `scout`/`skeptic` plus its target test file instead of running broad repo searches.
   - Implement only that round's fixes cleanly within `AGENTS.md` §2 boundaries and `<500` lines/file, adding honest real-boundary tests and keeping `PROJECT_MAP.md` true (`AGENTS.md` §4).
   - Run `pnpm run check:round` and targeted `pnpm exec vitest run <related-test-files>` (fast per-round gate; full `check:agent` runs once at finalization).
   - When UI/CSS changed, run `pnpm run screenshot <affected-areas>` and inspect **only** the newly affected mobile (390px) and desktop (1280px) PNGs.
   - Report touched files, tests run, and inspected PNGs to the coordinator without committing.
2. **Spawn a fresh read-only `verifier-r<k>` (`critic-audit`)** with the round's approved fixes, the builder's report and the exact modified file list from `git status --short`.
   - `verifier-r<k>` follows `.agents/skills/critic-audit/SKILL.md` (read-only tools only, never shell/git commands) and inspects only touched files plus the round's affected mobile/desktop PNGs (omitting unchanged `mobile.png`/`desktop.png` when base gameplay/global tokens were not touched).
   - Replies `VERDICT: PASS` or `VERDICT: NEEDS_WORK` (concrete file + line blockers).
3. **Self-Heal or Atomic Commit:**
   - On `VERDICT: NEEDS_WORK`: up to **2 self-heal attempts** within the round (escalating per §2). If one fix in a batch still fails, have the builder take out only that fix and re-run the round's checks. If the whole round still fails, revert its uncommitted changes and untracked files. Log the rejection with blocker summary in the ledger, and advance.
   - On `VERDICT: PASS`: coordinator commits the round atomically on the loop branch with a Conventional Commit that names each fix, logs it under Accepted in the ledger, and ends both workers before starting round `k + 1`.
   - Coordinator does **not** redundantly re-read PNGs already audited by `verifier-r<k>`.

## 4. Finalization & Handoff

1. Confirm no worker is still running.
2. Run the full `pnpm run check:agent` **once** on the final branch HEAD (skip if HEAD already passed full `check:agent` with a clean working tree) and capture exact test counts.
3. Push `loop/<YYYY-MM-DD>-<slug>` with `git push -u origin <branch>` and open a **draft PR** against `main` listing:
   - **Frame** (Lens, Red lines, Budget, Candidates, Done when, Models, Version History)
   - **Accepted Rounds** (commit SHA, evidence, tests)
   - **Rejected / Reverted Ideas** (with `skeptic` or `verifier` reasons)
   - **Approved, Not Done** (`skeptic`'s full entry for each, so a later run can continue without a new search; omit when none)
   - **How to Verify on Staging:** Exact 1-step click paths or `window.sanakenno*` console preview commands for every accepted round, plus the automated `sanakenno-staging` / `staging.sanakenno.fi` preview note
   - **`Action Required (Manual Ops):`** only when human ops steps exist (omit when none)
4. Finish with a **1-Screen Curation Brief (<25 lines)** matching `AGENTS.md` Law 5.
