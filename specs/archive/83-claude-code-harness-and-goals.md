# Spec 83: Claude Code Harness & Goals

Status: shipped
Branch: spec/83-claude-code-harness
Execution: isolated

## 1. Objective

Let the curator switch between Antigravity and Claude Code and get the same workflow from the same files, and let either tool draft goals for unattended runs. Also give small changes a path without a spec, in both tools. Requested directly by the curator on 2026-12-26.

## 2. Invariants & Non-Goals

- **Preserved Invariants:**
  - **One source of truth:** `AGENTS.md` and `.agents/skills/` stay the only copy of the workflow. Claude Code reads them through symlinks.
  - **Antigravity behaviour:** The `autonomous-loop` roles, models, budgets, gates and `swarm` rules stay the same. Only their location changes.
  - **Law 1:** Sync, scoring, login, database and API changes always need an approved spec or Frame. A goal never replaces an approved spec or a Frame.
  - **Curator merges:** No agent pushes to `main` or merges.
- **Explicit Non-Goals:**
  - App code, database, CI or deployment changes.
  - Enforcing the `main` rule on GitHub (branch protection is a repository setting).

## 3. Contract & Architecture

- **Small Change Path (`AGENTS.md` Law 1):** Wording, visual tweaks, docs and contained obvious fixes need a short PR description, `check:agent`, screenshots when UI changed, and the curator's look at staging, but no spec or critic audit. `spec-next`, `curate-accept`, `write-goal` and `critic` point to it.
- **Docs stay true:** `AGENTS.md` §4 makes every change, small ones included, correct the `PROJECT_MAP.md` lines it affects in the same commit. The critic compares those lines with the code. `specs/archive/` stays as immutable history, and differences from it are not findings.
- **`critic-audit`:** Defines what counts as a blocker, so audits report only what breaks the spec, the rules or the game.
- **Shared skills:** `.claude/skills/<name>` is a relative symlink to `.agents/skills/<name>` for every shared skill.
- **`autonomous-loop`:** `SKILL.md` holds the tool-neutral protocol. `harness/antigravity.md` holds the `swarm` calls and Gemini models, `harness/claude-code.md` the subagents and Claude models. The Frame gains an optional measurable `Done when`.
- **`write-goal` (shared, new):** Turns a rough intention into a `/goal` command for an approved spec queue or a Frame, with provable conditions, a turn limit and a `BLOCKED:` exit. It never starts the run.
- **`.claude/agents/`:** `critic`, `scout` and `skeptic` have read-only tools. `builder` can edit and run commands. `critic` and `skeptic` use the session's model, `scout` and `builder` use Sonnet at high effort.
- **`.claude/rules/claude-code.md`:** Maps Antigravity mechanisms in the shared files to Claude Code and holds only Claude Code mechanics (critic input, commands, pull requests, goals, upkeep).
- **`.claude/settings.json`:** Allows the routine check, git and PR commands, denies merges and reading `.env` files, installs missing dependencies at session start, and runs `hooks/guard-main.mjs`, which refuses pushes to `main`, pull request merges and force pushes other than `--force-with-lease`.
- **Version History (`packages/shared/src/version-history.json`):** `Skip (agent tooling)`

## 4. Acceptance Criteria & Verification

### New / Updated Tests (real boundaries, not mock-only)

- [x] **Integration (`tests/integration/claude-harness.test.ts`):** Every shared skill resolves through its symlink, the auditing subagents stay read-only, and the real hook process denies or allows each push and merge form.
- [x] **Integration (`tests/integration/docs-parity.test.ts`):** `PROJECT_MAP.md` lists every package, script, feature slice, React component and public API route (admin routes may use a wildcard), and names only files, components, identifiers, routes, tables and migrations that exist. Commands, links and paths in the instruction files resolve.
- [x] **Architecture (`tests/architecture.test.ts`):** `write-goal` is required, and both loop harness files state their balanced models and hard floor.

### Visual & Mechanical Gate

- [x] **Mechanical Gate:** `pnpm run check:agent` passes 100%
