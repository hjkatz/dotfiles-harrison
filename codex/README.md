# Harrison's Codex Instructions

This directory contains the Codex-native version of the Claude DSL in
`../claude/`.

The Claude version uses Graphviz DOT as its authoring format. Codex now uses
the same `.dot` DSL as its source of truth:

- `../claude/*.dot` is the shared process DSL.
- `../compiled/dsl/*.md` is generated Markdown for Codex context.
- `AGENTS.md.template` is only a small Codex adapter that points Codex at the
  compiled shared DSL.
- `skills/` stores trigger metadata and routing instructions, not a separate
  process manual.

## Files

- `AGENTS.md.template` - Codex adapter and pointers to the compiled shared DSL.
  `../templates/AGENTS.md.template` points here so the shared dotfiles compiler
  can build `../compiled/AGENTS.md`.
- `AGENTS.md` - symlink to `../compiled/AGENTS.md` for quick local inspection.
- `skills/process-maintenance/SKILL.md` - a focused skill for updating these
  process docs through the shared DSL.

## Activation

This setup manages Codex global guidance at `~/.codex/AGENTS.md`.

`make install` creates the active symlinks and replaces existing local files at
those managed paths. To do it manually:

```bash
$ ln -s ~/.dotfiles-harrison/compiled/AGENTS.md ~/.codex/AGENTS.md
```

For the skill, Codex reads user skills from `$HOME/.agents/skills`. The
dotfiles copy can be symlinked there:

```bash
$ mkdir -p ~/.agents/skills
$ ln -s ~/.dotfiles-harrison/codex/skills/process-maintenance ~/.agents/skills/process-maintenance
```

Restart Codex after changing global instructions or skill metadata.

Regenerate compiled prompt/context files and the compiled DSL with:

```bash
$ ~/.dotfiles-harrison/bin/compile-model-context
```

The helper intentionally does not source `~/.zshrc_local`, because that file can
contain shell startup side effects. Pass temporary overrides as environment
variables when needed:

```bash
$ AI_HUMAN_NAME=Harrison ~/.dotfiles-harrison/bin/compile-model-context
```

## Template Variables

Shared prompt/context variables live in `../zshrc.lib/user.zsh` with the
`AI_*` prefix:

- `AI_HUMAN_NAME`
- `AI_HUMAN_NICKNAMES`
- `AI_HUMAN_WORK_EMAIL`
- `AI_CLAUDE_NAME`
- `AI_CLAUDE_NICKNAMES`
- `AI_CODEX_NAME`
- `AI_CONTEXT_CODEX_ROOT`
- `AI_CONTEXT_CLAUDE_ROOT`
- `AI_CONTEXT_SHARED_DSL_ROOT`
- `AI_CONTEXT_COMPILED_DSL_ROOT`
- `AI_CONTEXT_CODEX_MAIN_PROCESS`
- `AI_CONTEXT_CODEX_PROCESS_MAINTENANCE`
- `AI_CONTEXT_CODEX_LANGUAGE_TOOLING`

Use `AI_*` for new overrides. The old `CLAUDE_*` variables are exported only as
compatibility aliases derived from `AI_*`.

## Source Notes

This is not a separate process port. Codex consumes generated Markdown compiled
from the same `.dot` files Claude uses. Claude-specific tool names are translated
by the adapter in `AGENTS.md.template`.

The Codex version keeps the intent:

- direct technical communication
- conservative edits
- explicit verification
- `rg` first for search
- no broad git staging
- no commits unless asked
- language/tooling detection before assuming commands
- reusable process updates only when a pattern is concrete and recurring
