# Autonomous Loop on Claude Code (subagents)

The main session is the coordinator. The roles are project subagents in `.claude/agents/`, spawned with the Agent tool.

| Loop role       | `subagent_type` | `Models: balanced`    | Tools                   |
| --------------- | --------------- | --------------------- | ----------------------- |
| `scout`         | `scout`         | Sonnet, high effort   | Read, Grep, Glob        |
| `skeptic`       | `skeptic`       | session model         | Read, Grep, Glob        |
| `builder-r<k>`  | `builder`       | Sonnet, high effort   | Read, Edit, Write, Bash |
| `verifier-r<k>` | `critic`        | session model         | Read, Grep, Glob        |

## Models

- The defaults live in each agent file, so omit `model` when spawning. For `Models: inherit`, or custom names, pass the matching alias as the Agent tool's `model`.
- **Hard Floor:** Never use `haiku` or an effort below `high` for a loop role.
- **Escalation:** Spawn a fresh `builder` with `model: "opus"` (or the session model when that is stronger), giving it the round's fixes, the critic's blockers and the diff path. For small, clear blockers, continue the same builder with SendMessage instead.

## Workers

- **Results come back only to the coordinator**, and a worker sees nothing but its brief. Keep the ledger in `.loop/ledger.md` (gitignored): the Frame, the candidate list, `skeptic`'s verdicts, and one line per round. Brief workers with that path instead of pasting the text. It also survives context compaction, so re-read it when resuming.
- **Wait for each worker** before the next step: the phases are sequential, and only one worker may edit at a time. A finished subagent needs no kill step.
- **Audit input:** The critic cannot run git. Before spawning it, run `git add -A` and `git diff --cached --output=.loop/round.diff`, and give it that path plus the output of `git status --short`.
- **Revert a failed round:** `git restore --staged --worktree .`, which also removes the round's new files because they are staged. Run `git add -A` first if the builder touched anything since the last audit.
- **Images:** Inspect PNGs with Read.

## Dev Server & Delivery

- Start `pnpm run dev` with `run_in_background: true`. On the curator's own computer, give `http://localhost:5173` as the preview. In a cloud session the curator cannot reach it, so point to the staging preview that CI posts on the PR.
- Open the draft PR as described in `.claude/rules/claude-code.md`.
