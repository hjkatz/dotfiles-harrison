---
name: process-maintenance
description: Update or audit Harrison's shared AGENTS.md instructions, supporting references, portable skills, and the client adapters that load them.
---

# Process maintenance

Use the dotfiles checkout (`$DOTFILES`, normally `~/.dotfiles-harrison`).

1. Read `agents/README.md` for the source and install paths.
2. Put rules that apply to every task in `agents/AGENTS.md.template`. Use a Markdown
   file under `agents/references/` for task-specific guidance, a skill under
   `agents/skills/` for a reusable procedure, and the client adapter for native settings.
3. After editing a template, run `bin/compile-model-context AGENTS.md CLAUDE.md`
   and check the rendered files under `compiled/`. References are read directly.
   If you add a skill, run `make install-agent-context` to refresh the client links.
