---
name: swarm
description: "Fan out N parallel workers, drain them, and return one report. Use for /swarm, 'swarm this', or parallel coverage, races, gauntlets, and exploration."
disable-model-invocation: true
---

# Swarm

In Claude Code, a model value is `<model> <effort>`, such as `opus high`: pass them as the `Agent` call's `model` and `effort`. `model` takes only `opus`, `sonnet`, `haiku`, or `fable`. A value that starts with a seat name, such as `codex gpt-6.2-astra high` or `gemini gemini-4-neon xhigh`, runs through the [seat](../seat/SKILL.md) skill instead of `Agent`. A value's family is its first word (`opus`, `fable`, or a seat such as `gemini`), its effort is its last word, and every model `Agent` takes counts as Claude when a check compares vendors. `auto` and `inherit-parent` mean omit `model`. Claude Code loads `~/.claude/rules/pstack-models.md` into every session, so its role lines are already in context.

In Claude Code, run another pstack skill by reading its `SKILL.md` and following it, because the `Skill` tool refuses most pstack skills. A skill named `x` is at `../x/SKILL.md` from this file, and the principle skill `x` is at `../principle-x/SKILL.md`. When the user should type a skill, write `/pstack:<name>`.

In Claude Code, `Agent` has no `readonly`, `environment`, or `cloud_base_branch` field. For a read-only worker, use `subagent_type: "Explore"` and tell it not to edit files. For a cloud worker, pass `isolation: "worktree"` and name the branch or commit it checks out.

## Start

Open a todolist with one entry per phase before launching anything.

1. Frame
2. Fan out
3. Aggregate
4. Report

## Phase A: Frame

1. State the done predicate and the artifact or report the swarm must return.
2. Choose the shape. Partition into slices, race N workers on identical briefs, or mix both. For a race or mixed shape, declare `first pass`, `rank all`, or `best-of` before spawning.
3. Pick the worker model from the `swarm workers` line in `~/.claude/rules/pstack-models.md`. If the rule or that line is missing, use `opus high`. For `auto` or `inherit-parent`, omit `model` so the workers run on the parent model. If the `Agent` tool rejects a slug, use the default and say so. If it rejects the default, use the closest valid slug of the same family from its error message. For a model race, name each arm's model up front. Pick each subagent's reasoning level for the job, per the Subagents section of the **poteto-mode** skill.
4. Give each worker its own writable output when it writes. When workers verify or measure commits, each brief names the exact SHAs. A measurement brief also names the method (sample count, what one sample is, order). The worker records both in its result.

## Phase B: Fan out

Spawn all N workers in one message with `subagent_type: "general-purpose"`, `environment: "cloud"`, `run_in_background: true`, and the step 3 model, left unset for `auto` or `inherit-parent`. Use `environment: "local"` only when the worker needs access to something on the user's computer.

When a worker must start from a non-default pushed branch, pass `cloud_base_branch`.

Every brief stands alone. Include the goal, scope, exact slice or race arm, how to verify, and what to report. Reports use `PASS`, `ISSUES`, or `BLOCKED` with evidence. A worker that can prove a defect reports `ISSUES` and lists every issue it can prove, not only the first.

If a worker drops out, proceed with N-1 and note it.

## Phase C: Aggregate

Read the terminal results. Drop a result that does not record the SHAs and method its brief names, and respawn that worker once. After a second miss, record a gap. A gap does not count as a pass. For coverage, every required slice needs a result. For a race, apply the selection rule declared up front. Use first pass, rank all, or best-of. Do not paste raw worker dumps.

## Phase D: Report

Return one consolidated in-chat report with a result table, issue one-liners, gaps or dropouts, and the race rule when used.
