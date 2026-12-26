# Working Here with Claude Code

`AGENTS.md` and `.agents/skills/` are shared with Antigravity and hold the workflow. This file only says how Claude Code carries it out. When a shared file names an Antigravity mechanism, use the equivalent below.

| Shared instructions say                    | In Claude Code                                                                                                        |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Read-only critic subagent (`critic-audit`) | Agent tool with `subagent_type: "critic"`                                                                             |
| `swarm`, `scout`, `skeptic`, `builder`     | The subagents in `.claude/agents/`, run as `.agents/skills/autonomous-loop/harness/claude-code.md` describes          |
| `/grill-me`                                | Interview the curator: AskUserQuestion where available, otherwise one message with the open questions                 |
| File viewer, `view_file`                   | Read, which shows PNGs                                                                                                |
| Background daemon (`IsDaemon: true`)       | Bash with `run_in_background: true`                                                                                   |
| Remote Preview on `http://localhost:5173`  | Only when running on the curator's own computer. From a cloud session, link the staging preview that CI posts on the PR |
| New Worktree Mode, one agent per spec      | `claude --worktree <name>`, or a separate thread or session per `isolated` spec                                       |

## Project Subagents

`critic`, `scout`, `skeptic` and `builder` load when a session starts with this repository. If one is reported as not found, which happens when the repository was attached mid-session, spawn `general-purpose` instead and start its brief with: "Read `.claude/agents/<name>.md` and act as that agent. Use only the tools it lists."

## Critic Audits

The critic has no shell. Before spawning it, run `git add -A` and `git diff --cached --output=.loop/round.diff` (`mkdir -p .loop` first; the folder is gitignored). Give it the spec path, that diff path, and the `git status --short` list. After fixing blockers, refresh the diff and ask the same critic to re-check with SendMessage.

## Running Commands

- `pnpm run check:agent` takes a minute or more, so set a Bash timeout of 600000.
- If `node_modules` is missing, run `pnpm install --frozen-lockfile` before any check.

## Pushing & Pull Requests

- Never push to `main` and never merge a pull request. The curator merges, and a merge deploys to production. A hook blocks both locally, but project threads on claude.ai do not run repository hooks, so there it is on you.
- Open pull requests with `gh pr create`. Where `gh pr` is refused, use `gh api repos/kvjanhun/sanakenno.fi/pulls -f title=… -f head=… -f base=main -F draft=true -F body=@<file>`.

## Goals

- When asked for a goal, or for something to run until it is done, use the `write-goal` skill.
- If a message contains goal text but no `/goal` is active, treat its conditions as the definition of done: check them against real output before ending the turn, and keep working while any is unmet.

## Changing These Instructions

- Edit shared skills in `.agents/skills/`, not through the symlinks in `.claude/skills/`. Give a new shared skill its own symlink: `ln -s ../../.agents/skills/<name> .claude/skills/<name>`.
- Put a rule that both tools need in `AGENTS.md` or a shared skill. Put only Claude Code mechanics here or in `.claude/agents/`.
