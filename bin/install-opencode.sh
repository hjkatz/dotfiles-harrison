#!/usr/bin/env bash
set -euo pipefail

dotfiles_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
config_dir="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
config_file="$config_dir/opencode.json"

if [[ -e "$config_file" || -L "$config_file" ]]; then
    printf 'Keeping existing OpenCode config at %s\n' "$config_file"
    exit 0
fi

# OpenCode writes global MCP entries to opencode.json, so install a local copy.
umask 077
mkdir -p -- "$config_dir"
cp -n -- "$dotfiles_dir/opencode/opencode.json" "$config_file"
printf 'OpenCode config available at %s\n' "$config_file"
