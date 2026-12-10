# Sanctuary's fork of cursor/plugins

This branch, `sanctuary`, is Amelius's fork of Cursor's plugins repository, kept to run **pstack** in Claude Code, with Codex and Gemini as extra seats. `origin` is `github.com/ameliust/cursor-plugins`, which is public, so anything committed here is public. `upstream` is `github.com/cursor/plugins`.

## Working on pstack

- Edit `pstack/`. Don't edit `harness/pstack/claude-code/` by hand: `node scripts/generate-pstack-harness-trees.mjs` writes it from `pstack/`. How the Claude Code copy differs from Cursor's is in `pstack/docs/harness/claude-code/README.md`.
- Before a commit, run these from the repository root. Each exits non-zero when something drifted.
  - `node scripts/generate-pstack-harness-trees.mjs`, then the same command with `--check`
  - `node scripts/check-pstack-docs.mjs`
  - `node scripts/validate-plugins.mjs` (once per clone: `npm install --no-save ajv ajv-formats fast-check@4.5.3`)
- Codex and Gemini seats run through `pstack/skills/seat/`. Which model sits in which role is set per machine in `~/.claude/rules/pstack-models.md`. Its seat lines are written by hand, so `setup-pstack` edits that file rather than overwriting it.
- Most skills are typed-only (`disable-model-invocation: true`). Read a skill's frontmatter before saying whether the model can pick it up.

## How a change reaches a Claude Code session

- Installed from this folder (a directory marketplace), Claude Code reads the folder itself, so a generated change takes effect at the next session start.
- Installed from GitHub, Claude Code runs a cached copy, and `claude plugin update` copies it again only when the `version` in the manifests changes. The generator stamps that version as `<upstream version>-sanctuary-<12 hex characters of a hash of the tree>`, so every generated change gets a new one.

## Tracking

Work on this fork is tracked in the Ipseon tracker (beads), under epic `ipseon-mnj`.
