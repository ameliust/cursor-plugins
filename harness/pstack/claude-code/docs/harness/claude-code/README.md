# pstack in Claude Code

`node scripts/generate-pstack-harness-trees.mjs` writes Claude Code's copy of pstack to `harness/pstack/claude-code/`. In that copy, Cursor's names are replaced with Claude Code's (`Task` becomes `Agent`, `~/.cursor/` paths become `~/.claude/` paths, model slugs become `<model> <effort>`), and each note in this folder is pasted below the title of every skill that needs it. The generator fails when a skill uses a Cursor name that has neither a replacement nor a note.
