---
name: architect
description: "Sketch types, signatures, and module structure before code, then stay in the loop while implementation fills in. Use for /architect, 'architect this', 'design this', or non-trivial work where jumping to code would lock in the wrong shape."
disable-model-invocation: true
---

# Architect

In Claude Code, run another pstack skill by reading its `SKILL.md` and following it, because the `Skill` tool refuses most pstack skills. A skill named `x` is at `../x/SKILL.md` from this file, and the principle skill `x` is at `../principle-x/SKILL.md`. When the user should type a skill, write `/pstack:<name>`.

Before writing code, trace every system the change touches, then sketch two different shapes for it (types, signatures, module boundaries) and pick the one where each piece of state has one owner, each task has one way to do it, and callers need to know least. Redesign instead of patching if workarounds repeat.

For a large or contested design, run the **arena** skill instead of sketching alone.
