# Dotfiles-Harrison README

This repo holds customizations for many programs and environments.

### What is this repository for?

* Dotfiles
* Configurations
* Settings
* Custom Commands
* Custom Functions

## Agent instructions and skills

Run `make install-agent-context` to render and link shared instructions and skills
without installing a coding client. Edit [shared instructions](agents/AGENTS.md.template),
[on-demand references](agents/references/), and [skills](agents/skills/) in one place.
See the [agent setup guide](agents/README.md) for client discovery and migration.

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
Use `/rename <title>` to change the name, `/pin-session` (or `☆`/`★` in the
right sidebar) to pin/unpin a session, `/archive` or `/close` (or `×` in the
right sidebar) to archive it, and the collapsible **Archived** section (or
`/archived`) to browse and restore archived sessions. Built-in tabs are set to
`"off"` in [`opencode/cli.json`](opencode/cli.json) in favor of this sidebar
panel (**Ctrl+X**, then **B** toggles the sidebar).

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
`make install-opencode` also links `opencode-mem`'s [settings](opencode/opencode-mem.jsonc)
and [memory workflow instructions](opencode/MEMORY.md),
links Deliberation's [commands and agents](opencode/deliberation) from the same
pinned release, and installs the local [`notifications`](opencode/plugins/notifications/tui.js)
TUI plugin (disabling built-in `opencode.notifications` in [`opencode/cli.json`](opencode/cli.json))
for silent terminal notifications showing `<session> (<agent>)` and the project
name on completion, questions, and errors without permission alerts.

`opencode-mem` keeps its encrypted Turso database local in `~/.opencode-mem/data`
(with the key at `~/.config/opencode/opencode-mem-db.key`, outside Git), exposes
a local web UI at `http://127.0.0.1:4747`, and uses `openrouter/anthropic/claude-haiku-5.5`
for background capture. Use `/ask-gpt` with a signed-in Codex CLI or `/ask-all`
for Deliberation; provider logins and credentials stay on the Mac, outside the repo.

`make install-opencode` also installs the shared agent context. OpenCode loads it
alongside its own global `AGENTS.md` and discovers portable skills via
`~/.agents/skills`. Install OpenCode-only skills under [`opencode/skills/`](opencode/skills/).

### Defaults

The server config opens in Plan mode and disables session sharing. Routine shell
commands and external directory reads use OpenCode's default policy (still asking
on `.env` reads) so background session tabs do not pause waiting for foreground
auto-accept. Use `/agents` to select Build when you're ready to make edits.

### OpenRouter

OpenRouter is built into OpenCode 2. Run `opencode`, select **OpenRouter** in
`/connect`, and choose a model in `/models`. On a machine where the OpenCode
server already receives `OPENROUTER_API_KEY` from your secret manager, go
straight to `/models`. See the [OpenCode provider guide](https://opencode.ai/docs/providers#gateways).

To use an Ori-managed sign-in, run `ori login` and `ori opencode`. That launcher
supplies Ori's OpenRouter credentials and settings to the OpenCode session.
Both launch methods use the linked OpenCode configs. See the
[Ori Harness guide](https://openrouter.ai/docs/guides/ori/harness).
