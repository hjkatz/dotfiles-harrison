# Shared agent setup

Use `make install-agent-context` from the dotfiles checkout to compile and install
shared instructions and skills. Template rendering uses Zsh and `md5sum`
(`coreutils` on macOS). Both `make install` and `make install-opencode` also run
this target. For an agent-context-only setup, install and sign in to your coding
client separately.

## Where to make changes

| Change | Source |
| --- | --- |
| Personal working agreements that apply to every task | [`AGENTS.md.template`](AGENTS.md.template) |
| Task-specific guidance needed only in certain situations | [`references/`](references/) |
| Reusable skills and their supporting files | [`skills/<name>/SKILL.md`](skills/) |
| Claude Code imports, hooks, and commands | [`templates/CLAUDE.md.template`](../templates/CLAUDE.md.template) and [`claude/`](../claude/) |
| OpenCode settings, commands, and plugins | [`opencode/`](../opencode/) |

Run `bin/compile-model-context AGENTS.md CLAUDE.md` after editing the templates
to regenerate the instruction files under `compiled/`. The shared template
accepts `AI_HUMAN_NAME` and `AI_HUMAN_WORK_EMAIL`. References are plain Markdown
and are read directly. Add one when a recurring task needs guidance that the
repository's own instructions and existing skills don't already cover.

Use the [Agent Skills format](https://agentskills.io/specification) for new skills.
Add the skill folder here and rerun `make install-agent-context`. Use `/bro` in
Claude Code or OpenCode, or `$bro` in Codex. The [bro skill](skills/bro/) comes
from [bro-skill](https://github.com/luchasarie/bro-skill/tree/6c08e7ee5eb8ef8b9bf0588d400170654abc256b).

## How clients load the files

| Client | Instructions | Skills |
| --- | --- | --- |
| Codex | `~/.codex/AGENTS.md` links to `compiled/AGENTS.md` (respects `CODEX_HOME`). | `~/.agents/skills` |
| Claude Code | `~/.claude/CLAUDE.md` imports the shared instructions and `~/.claude/local/CLAUDE_LOCAL.md` (respects `CLAUDE_CONFIG_DIR` for the entry point). | Individual links under `~/.claude/skills` or `$CLAUDE_CONFIG_DIR/skills` |
| OpenCode | `instructions` in [`opencode.json`](../opencode/opencode.json) adds `~/.agents/dotfiles/AGENTS.md` alongside OpenCode's own global instructions. | `~/.agents/skills` plus the client's native skill sources |

`~/.agents/dotfiles/AGENTS.md` links to `compiled/AGENTS.md`, letting clients
find it even if the checkout lives somewhere other than `~/.dotfiles-harrison`.
If you use a separate OpenCode config, add `"~/.agents/dotfiles/AGENTS.md"` to
its `instructions` array.

The installer retargets the dotfiles links from `codex/skills` and
`claude/skills`. It leaves unrelated files, links, and Claude's `synced` skills
in place. If a skill installer previously wrote a local skill through the old
`~/.agents/skills` link, that skill remains visible through its own link. If
`~/.agents/skills` is already a real directory, the installer adds individual
links alongside its existing entries. It reports collisions so you can choose
which version to keep. `make status` shows the links, `make test` checks them,
and `bash bin/install-agent-context.sh --uninstall` removes only the managed
agent context links.

If upgrading from the DOT setup, rerun `make install-agent-context` to render
the current guidance and remove the old dotfiles-managed `/reload-dsl` link.
