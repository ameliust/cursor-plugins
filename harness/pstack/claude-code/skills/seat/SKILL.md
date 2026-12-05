---
name: seat
description: "Run a worker on another vendor's model through that vendor's own CLI, for a harness whose subagent tool takes only one vendor's models. Use for /seat, or when a role value names a seat, such as `codex gpt-6.2-astra high` or `gemini gemini-4-hydrogen high`."
disable-model-invocation: true
---

# Seat

In Claude Code, a model value is `<model> <effort>`, such as `opus high`: pass them as the `Agent` call's `model` and `effort`. `model` takes only `opus`, `sonnet`, `haiku`, or `fable`. A value that starts with a seat name, such as `codex gpt-6.2-astra high` or `gemini gemini-4-neon xhigh`, runs through the [seat](../seat/SKILL.md) skill instead of `Agent`. A value's family is its first word (`opus`, `fable`, or a seat such as `gemini`), its effort is its last word, and every model `Agent` takes counts as Claude when a check compares vendors. `auto` and `inherit-parent` mean omit `model`. Claude Code loads `~/.claude/rules/pstack-models.md` into every session, so its role lines are already in context.

In Claude Code, run another pstack skill by reading its `SKILL.md` and following it, because the `Skill` tool refuses most pstack skills. A skill named `x` is at `../x/SKILL.md` from this file, and the principle skill `x` is at `../principle-x/SKILL.md`. When the user should type a skill, write `/pstack:<name>`.

A seat is a worker that runs in another vendor's harness. It gives a panel a second vendor's judgment. A judge or reviewer from the author's own vendor tends to share the author's blind spots, so a mixed panel is worth the extra step.

A role value names a seat as `<seat> <model> <effort>`, such as `codex gpt-6.2-astra high`. The seat name is the vendor for every vendor check, such as the arena cross-judge rule.

| Seat | Runs | Needs |
| --- | --- | --- |
| `codex` | OpenAI's Codex CLI | `codex` on PATH and signed in. |
| `gemini` | Google's Antigravity CLI | `agy` on PATH and signed in. `agy models` lists the model names. |

A seat value whose seat is not in this table cannot run yet. Drop that seat, keep the rest of the panel, and say so.

## Run a seat

1. Give the seat its own git worktree, as the **arena** skill does for any candidate. A judge or reviewer that only reads can share the base checkout. Install what the task needs to run before you start, because the seat's commands have no network.
2. Write the brief to a file outside the worktree. Open it as the **poteto-mode** skill opens any kickoff, with the `worker.md` line. Then say who you are and who you work for, because the seat sees none of this session. State the goal, the task, what to produce, and where to put it. Ask it to list any step it could not do.
3. Start the script in the background with your shell tool, one call per seat, so that you are told when it ends:

   ```bash
   node <this folder>/scripts/seat.mjs --seat <seat> --worktree <dir> --brief <file> --out <new dir> \
     --model <model> --effort <effort> [--mode write|read] [--timeout-min <minutes>]
   ```

   Use `--mode write` for a candidate, and for a reviewer that must run tests or a build. Use `--mode read` for a judge or a reviewer that only reads. `--out` must be a new or empty folder outside the worktree, one per run. The timeout defaults to 30 minutes.
4. When it ends, read `<out>/result.json` first, then `<out>/report.md`.

## Read the result

| Field | Meaning |
| --- | --- |
| `completed` | The seat finished its turn. When it is false, treat the seat as a dropout, proceed with the others, and say so. A completed turn can still say "I could not do this", so read the report. |
| `exitCode` | 0 only when the seat completed and left a report. 124 means the timeout stopped it. |
| `notices` | What the seat's CLI reported: warnings, a rerouted model, a refused model, an account out of usage. A healthy run can have entries. |
| `report` | The path of the seat's final message, or null when there is none to trust. |
| `usage` | The tokens the run spent. |
| `threadId` | The seat's session, for finding its transcript under the vendor's home folder. |

You own the seat's work, as you own any subagent's. Read what it changed with `git -C <worktree> status` and `git -C <worktree> diff`, and write your own summary.

## What to expect

These describe how each seat behaved, so a lead knows what to plan for. They are not guarantees.

### codex

Seen with codex-cli 0.169.0 on Linux.

- It runs with the user's own Codex setup: their config, the repository's `AGENTS.md`, and the repository's `.codex/` config and hooks when the user trusted that repository. It does not read `CLAUDE.md`.
- The script turns off the connected apps and plugins of the signed-in account, such as GitHub and Notion, because those act as the account's owner outside the worktree. Everything else is as Codex ships it, web search included.
- In `write` mode its commands could edit the worktree and temp folders, and nothing else. `git add` and `git commit` failed in a linked worktree, so the lead commits.
- In `read` mode its commands could not write at all, temp folders included, so a test suite that writes a cache fails there.
- Its commands had no network in either mode.
- It never asks a person a question. A command the sandbox refuses fails and the run goes on.

### gemini

Seen with agy 1.5.16 on Linux.

- It runs with the user's own Antigravity setup. No connected app, plugin or MCP server was configured, so the script turns nothing off. If the user adds one, a seat gets it.
- It has web search and tools for starting other agents.
- In `write` mode it edited files in the worktree and ran the tests there. A write outside the worktree needs a permission that a headless run cannot ask for. The run then ends with no report, and `notices` says which permission was missing.
- It reads only inside its worktree. Reading another folder needs a permission a headless run cannot ask for, and the run ends with no report. For a judge, point `--worktree` at a folder that holds every candidate.
- `read` mode asks for its plan mode. Whether that stops a write was not measured, so tell a judge in the brief to change nothing.
