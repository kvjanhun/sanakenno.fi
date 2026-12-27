# Autonomous Loop on Antigravity (`swarm`)

Use the native `swarm` with `workspace: "inherit"`.

## Models (`Models: balanced`)

Call `swarm(action: "models")` once before spawning the first worker to confirm availability (fall back to `inherit` whenever a target model is unlisted).

- **Hard Floor:** Never route any loop role (`scout`, `skeptic`, `builder-r<k>`, `verifier-r<k>`) to `*flash*` or `*-low` models.
- **`skeptic`:** `inherit` (omit `model`).
- **`scout`, `builder-r<k>`, `verifier-r<k>`:** `gemini-helium-high` (High-effort execution/coding model — avoids frontier quota stalls while keeping implementation and audit rigor high).
- **Escalation:** Keep `builder-r<k>` alive within the round and switch it to `inherit` via `swarm(action: "model")` for the self-heal turn.

## Workers

- **Spawn:** `swarm(action: "add")`. Never put unquoted placeholder `@<name>` strings (such as `@mention` or `@verifier`) inside a brief when that member does not yet exist — wrap placeholders in backticks or address `@coordinator` / `@all` so `swarm(add)` never rejects the call.
- **Brief by reference:** Point workers to `read_board(seqs: [...])` instead of re-pasting multi-KB essays onto the board: `skeptic` gets `[scoutSeq]`, `builder-r<k>` gets `[scoutSeq, skepticSeq]`, `verifier-r<k>` gets `[scoutSeq, skepticSeq, builderSeq]` plus the modified file list. When the Frame names Candidates, post that list first and use its seq as `scoutSeq`.
- **End:** `swarm(action: "kill", name: "<worker>")` immediately after `scout` and `skeptic` post, and for both round workers after the commit or revert. Confirm with `swarm(action: "status")` at finalization.
- **Images:** Inspect PNGs with `view_file`.
- **Revert a failed round:** `git checkout -- .` and remove the round's untracked files.

## Dev Daemon & Delivery

- Start `pnpm run dev` with `IsDaemon: true`; it keeps Remote Preview live. If UI/CSS changed in Remote mode and it is not running at handoff, start it then, and bookmark `http://localhost:5173` and the draft PR URL.
- Open the PR with `gh pr create --draft --base main`.
