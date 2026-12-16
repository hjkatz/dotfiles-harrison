# Dotfiles-Harrison README

This repo holds customizations for many programs and environments.

### What is this repository for?

* Dotfiles
* Configurations
* Settings
* Custom Commands
* Custom Functions

## OpenCode

Run `make install-opencode` to install OpenCode 2 and Ori, OpenRouter's launcher,
when missing. It also links the [OpenCode server config](opencode/opencode.json)
and [terminal preferences](opencode/cli.json) into `$XDG_CONFIG_HOME/opencode`
(default `~/.config/opencode`) and [Ori preferences](ori/config.json) to
`~/.ori/config.json`. The full `make install` does the same. In a new shell using
these dotfiles, both commands are on `PATH`.

On a normal terminal launch, OpenCode opens the session picker. Press **Esc**
to start from the home screen instead. Launches with `--continue`, `--session`,
or `--prompt` skip the picker. Use `/new <title>` to create and open a named
session, or `/new` to prompt for its title. If OpenCode autocompletes `/new`
on the first **Enter**, press **Enter** again to open the title prompt. Sessions
created without a title through other entry points get a name like `quiet-cedar`.
Use `/rename <title>` to change the name, and `/close` to close its tab while
keeping it in `/sessions`.

Edit the repo files directly or use **Open settings** in the OpenCode terminal.
The installed terminal plugin saves those changes back to `opencode/cli.json`
and restores the symlink after OpenCode replaces it. `make sync-opencode-settings`
is the manual fallback and can also import Ori's sign-in method and region if Ori
replaces its link. The sync uses `jq`. Sign-ins, API keys, and OpenRouter account
settings live outside the repo. The installer leaves differing local config
files in place until you explicitly sync or reconcile them.

Use `opencode.jsonc` in the same config directory for local overrides, such as
a model preference or machine-specific MCP settings. `opencode mcp add --global`
writes to the linked `opencode.json`, so use the local override file for MCP
entries you don't want in Git.

The global config installs PR Signature, OpenCode Handoff (`/handoff`), and
OpenCode Memory (`opencode-mem`), and registers the Deliberation MCP server.
`make install-opencode` also links `opencode-mem`'s [settings](opencode/opencode-mem.jsonc),
links Deliberation's [commands and agents](opencode/deliberation) from the same
pinned release, and installs and configures Agent Notifications for silent
desktop alerts (completion, questions, and errors; permission alerts off).
On a new Mac, allow **ClaudeNotifier** in **System Settings → Notifications**.

`opencode-mem` keeps its encrypted Turso database local in `~/.opencode-mem/data`
(with the key at `~/.config/opencode/opencode-mem-db.key`, outside Git), exposes
a local web UI at `http://127.0.0.1:4747`, and inherits the active session's model
for background capture. Use `/ask-gpt` with a signed-in Codex CLI or `/ask-all`
for Deliberation; provider logins and credentials stay on the Mac, outside the repo.

### Portable skills

`make install-opencode` links the global OpenCode skills directory to
[`opencode/skills/`](opencode/skills/) and `~/.agents/skills` to
[`codex/skills/`](codex/skills/), which both Codex and OpenCode read. Personal
skills installed into those locations appear in this checkout; commit the skill
folder and its supporting files to bring it to another machine. Existing
nonempty skill directories with unrelated files are kept in place.

For Claude Code, put each portable skill in [`claude/skills/`](claude/skills/)
as `<name>/SKILL.md` and rerun `make install-opencode` to link it into
`~/.claude/skills`. Claude's synced skills and work-managed skill sources
stay in their existing locations.

The shared [`bro` skill](codex/skills/bro) is from [bro-skill](https://github.com/luchasarie/bro-skill/tree/6c08e7ee5eb8ef8b9bf0588d400170654abc256b).
Use `/bro` in OpenCode or Claude Code to simplify the last answer, or
`/bro <text>` to simplify pasted text. In Codex, use `$bro`.

### Defaults

The server config opens in Plan mode, disables session sharing, and sets shell
commands and external paths to `ask`. The terminal preferences retain the
current auto-accept setting. Use `/agents` to select Build when you're ready
to make edits.

### OpenRouter

OpenRouter is built into OpenCode 2. Run `opencode`, select **OpenRouter** in
`/connect`, and choose a model in `/models`. On a machine where the OpenCode
server already receives `OPENROUTER_API_KEY` from your secret manager, go
straight to `/models`. See the [OpenCode provider guide](https://opencode.ai/docs/providers#gateways).

To use an Ori-managed sign-in, run `ori login` and `ori opencode`. That launcher
supplies Ori's OpenRouter credentials and settings to the OpenCode session.
Both launch methods use the linked OpenCode configs. See the
[Ori Harness guide](https://openrouter.ai/docs/guides/ori/harness).
