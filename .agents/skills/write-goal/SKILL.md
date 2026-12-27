---
name: write-goal
description: Turn a rough intention into a ready-to-paste /goal command for an unattended run (the approved spec queue, or an autonomous-loop Frame with a measurable end). Use when the curator wants to create, draft or improve a goal, or asks for something to run on its own until it is done.
---

# Write Goal

Produce one `/goal` command that the curator can paste. **Never start the work yourself:** the curator starting the goal is what authorizes the run (`AGENTS.md` Law 1).

A goal keeps the session going until a separate evaluator model agrees that the condition holds. In Claude Code that evaluator only reads the conversation. It runs no commands and opens no files, so a condition works only if the agent's own output can show it.

## Process

1. **Pick the kind of run:**
   - **Queue:** the work is one or more `approved` specs → use `execute-spec`.
   - **Loop:** open-ended improvement of one area, with or without a number to reach → use `autonomous-loop`.
   - **Small change** (`AGENTS.md` Law 1): it needs neither a goal nor a spec. Say so and offer to do it directly.
   - **None of these:** a specific feature, a DB migration, a new dependency, or a product decision → say so and use `spec-next` first. A goal never replaces an approved spec.
2. **Look before asking.** Read `specs/00-backlog.md` and the relevant part of `PROJECT_MAP.md`. For a measurable target, run the measuring command now, so the goal states today's value and a reachable target. Ask at most one round of questions, and only for what changes the outcome (usually the Lens or the Red lines).
3. **Fill in the template** and keep it under 2,000 characters (Claude Code's limit is 4,000).
4. **Check it against this list:**
   - One end state, stated as something that is either true or false.
   - Each condition names its proof: a command and its result, a verdict line, or a URL.
   - What must not change is listed.
   - It has a turn limit and a `BLOCKED:` exit, so it cannot run forever, guess at a product decision, or grind against a broken environment.
   - It cannot be met by weakening tests, thresholds or checks.
5. **Reply with** the command in a code block, then one or two lines on what it will deliver and what you assumed.

## Templates

**Queue** (list the spec numbers; `isolated` specs get one goal and one pull request each):

```text
/goal Follow .agents/skills/execute-spec/SKILL.md for specs <NN, NN>.
Done when this conversation shows all of these:
1. `grep -E "^\| (NN|NN) " specs/00-backlog.md` printing one `shipped` row for each listed spec.
2. A latest critic-audit verdict of "VERDICT: PASS" for each listed spec.
3. After the last commit: `pnpm run check:agent` exiting 0, then `git status --short` printing nothing.
4. The pull request URL and the Curation Brief.
Constraints: never push to main or merge; never skip, delete or weaken a test or check to pass.
Stop early if a product or UX decision, missing access or a broken environment blocks the work: commit what is finished and write "BLOCKED: <reason>". Otherwise stop after <40> turns and report what is left.
```

**Loop** (without a number to reach, drop the `Done when` line; fill in or drop the words in brackets):

```text
/goal Follow .agents/skills/autonomous-loop/SKILL.md with this Frame.
Lens: <area>
Red lines: <files, behaviour or dependencies that must not change>; all PROJECT_MAP.md invariants; no DB migrations; no new dependencies
Budget: max_rounds <3>
[Candidates: <draft PR whose Approved, Not Done list to continue>]
Done when: <command> reports <value> (today: <value>)
Models: balanced
Version History: Skip
The run is complete when this conversation shows all of these:
1. [The Done when result, or] every fix the skeptic approved recorded as accepted, rejected or Approved, Not Done, or an early stop that the skill defines (such as NO_FINDINGS or 0 approved).
2. A latest critic-audit verdict of "VERDICT: PASS" for each accepted round.
3. If any round was accepted: after the last commit, `pnpm run check:agent` exiting 0, then `git status --short` printing nothing, and the draft pull request URL.
4. The Curation Brief, including rejected ideas with reasons.
Constraints: never push to main or merge; never skip, delete or weaken a test or check to pass.
Stop early if a product decision, missing access or a broken environment blocks the work, and write "BLOCKED: <reason>". Otherwise stop after <60> turns and report what is left.
```

## Starting It

- **Antigravity, and Claude Code in the terminal, desktop app or Remote Control:** paste the command. In Claude Code, use auto mode for an unattended run, `/goal` to see progress, and `/goal clear` to stop.
- **Where `/goal` is not available as a command:** paste the same text as a message. The agent then checks the conditions itself before it ends its turn.
