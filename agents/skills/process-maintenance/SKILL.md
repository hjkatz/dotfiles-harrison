---
name: process-maintenance
description: Update or audit Harrison's shared agent instructions, Graphviz DOT workflows, language guides, and the client adapters that load them.
---

# Process maintenance

Use the dotfiles checkout (`$DOTFILES`, normally `~/.dotfiles-harrison`).

1. Read `agents/README.md` for the source and install paths.
2. Edit `agents/AGENTS.md.template` for shared rules that apply on every task.
   Edit `agents/processes/*.dot` for detailed workflows and language references.
   Read the relevant graph and `agents/processes/style_guide.dot` before editing DOT.
3. Describe intent and capabilities in shared guidance. Keep client-specific
   configuration and tool names in their client adapters.
4. From the checkout, run `bin/compile-model-context AGENTS.md CLAUDE.md`.
5. Inspect `compiled/AGENTS.md`, the relevant `compiled/dsl/*.md` outputs, and
   `compiled/CLAUDE.md` if the adapter changed. Edit the source, never the generated files.
