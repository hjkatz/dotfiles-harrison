# Dotfiles-Harrison README

This repo holds customizations for many programs and environments.

### What is this repository for?

* Dotfiles
* Configurations
* Settings
* Custom Commands
* Custom Functions

## OpenCode

Install the OpenCode 2 CLI on a new machine through your preferred package manager.
For example, run `$ brew install anomalyco/tap/opencode-v2` with Homebrew or
`$ npm install -g @opencode/cli` with npm.
See the [OpenCode installation guide](https://opencode.ai/docs/) for other options.

Run `$ make install-opencode` from this checkout to copy the
[starter config](opencode/opencode.json).
The full `$ make install` also runs this step.
The destination is `$XDG_CONFIG_HOME/opencode/opencode.json`, or
`~/.config/opencode/opencode.json` by default.
Repeat installs preserve your existing config. Changes to the starter file apply
to new installations.
Use `opencode.jsonc` in the same directory for local overrides, including any
model preference or machine-specific MCP configuration.

The starter config opens in Plan mode, disables session sharing, and asks
before running shell commands or accessing paths outside the project.
Use `/agents` to select Build when you're ready to make edits.
Run `$ opencode` in a project, then use `/connect` and `/models` to set up a
provider and choose a model. OpenCode stores provider credentials locally.
See the [provider setup guide](https://opencode.ai/docs/cli/providers/).
