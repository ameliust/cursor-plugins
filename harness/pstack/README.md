# pstack harness tree

This folder is generated from `pstack/skills`, `pstack/agents`, `pstack/docs/guide`, `pstack/docs/harness/claude-code`, `pstack/README.md`, `pstack/LICENSE`, and `pstack/plugin.json`. Do not edit it by hand.

Each manifest in `claude-code/` carries pstack's version followed by `-sanctuary-` and a 12-digit hash of the tree's file contents. A change to a file's content changes the hash, barring a collision too unlikely to plan for, so `claude plugin update` picks it up. A change to a file's executable bit alone keeps the version.

Cursor uses `pstack/` directly, and Claude Code installs `claude-code/`. In the tree, Cursor's names are replaced with Claude Code's, and the notes in `pstack/docs/harness/claude-code` are pasted into the skills that need them. The tree leaves out the rest of `pstack/`, such as `pstack/automations` and `pstack/assets`. A relative link to a pstack file that the tree leaves out points at that file on GitHub `main` instead.

After editing those sources, run `node scripts/generate-pstack-harness-trees.mjs` from the repository root and commit the result.
