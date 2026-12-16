#!/usr/bin/env bash
set -euo pipefail

# Put Ori's install directory on PATH so its installer leaves shell startup files alone.
export PATH="$PATH:${ORI_INSTALL_DIR:-$HOME/.local/bin}"

if command -v ori >/dev/null 2>&1; then
    printf 'Ori is already installed.\n'
else
    curl -fsSL --proto '=https' https://openrouter.ai/labs/ori/install.sh | bash
    if ! command -v ori >/dev/null 2>&1; then
        printf 'The Ori installer did not put ori on PATH.\n' >&2
        exit 1
    fi
fi
