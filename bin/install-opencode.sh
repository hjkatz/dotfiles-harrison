#!/usr/bin/env bash
set -euo pipefail

dotfiles_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
config_dir="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
mode="${1:-}"
managed_configs=(
    opencode/opencode.json
    opencode/opencode-mem.jsonc
    opencode/plugins/dotfiles-settings-sync
    opencode/plugins/session-preferences
    opencode/cli.json
    opencode/skills
    codex/skills
    ori/config.json
)

if [[ "$mode" == --sync-cli-settings ]]; then
    config_dir="${OPENCODE_CONFIG_DIR:-$config_dir}"
    managed_configs=(opencode/cli.json)
else
    for source_file in "$dotfiles_dir"/opencode/{deliberation/agents,deliberation/commands,commands}/*.md; do
        if [[ -f "$source_file" ]]; then
            managed_configs+=("${source_file#"$dotfiles_dir"/}")
        fi
    done
    for source_file in "$dotfiles_dir"/claude/skills/*; do
        if [[ -d "$source_file" && -f "$source_file/SKILL.md" && "${source_file##*/}" != synced ]]; then
            managed_configs+=("${source_file#"$dotfiles_dir"/}")
        fi
    done
fi

sync_preferences() {
    local config_file="$1" source_file="$2" staged_file
    local filter

    # Import settings the apps can change without copying new plugin options or credentials.
    if [[ "$source_file" == */ori/config.json ]]; then
        filter='type == "object"
          and (del(.loginMode, .region) == ($repo[0] | del(.loginMode, .region)))
          and (.loginMode | IN(null, "oauth", "oidc", "api-key", "environment"))
          and (.region | IN(null, "global", "us", "eu"))'
    else
        filter='type == "object" and (.plugins == $repo[0].plugins)
          and (keys - ["$schema", "theme", "keybinds", "leader", "animations", "cursor", "mouse",
                       "scroll", "prompt", "session", "tabs", "diffs", "attention", "highlights",
                       "terminal", "mini", "plugins", "debug", "experimental"]) == []'
    fi

    staged_file=$(mktemp "$source_file.XXXXXX")
    if ! cp -- "$config_file" "$staged_file"; then
        rm -f -- "$staged_file"
        return 1
    fi
    if ! jq -es --slurpfile repo "$source_file" "length == 1 and (.[0] | $filter)" "$staged_file" >/dev/null 2>&1; then
        rm -f -- "$staged_file"
        printf 'Could not import %s automatically; reconcile it with %s first.\n' "$config_file" "$source_file" >&2
        return 1
    fi

    # Another client may have saved and linked a newer version while we validated this one.
    if [[ -L "$config_file" ]] || ! cmp -s -- "$staged_file" "$config_file"; then
        rm -f -- "$staged_file"
        return 0
    fi
    if ! mv -f -- "$staged_file" "$source_file"; then
        rm -f -- "$staged_file"
        return 1
    fi
    printf 'Saved %s to %s\n' "$config_file" "$source_file"
}

if [[ "$mode" == --sync-settings || "$mode" == --sync-cli-settings ]]; then
    if ! command -v jq >/dev/null 2>&1; then
        printf 'jq is required to sync settings.\n' >&2
        exit 1
    fi
else
    export PATH="$PATH:$HOME/.opencode/bin"
    if ! command -v opencode >/dev/null 2>&1; then
        curl -fsSL --proto '=https' https://opencode.ai/v2/install | bash -s -- --no-modify-path
    fi
    opencode_version=$(opencode --version)
    version_number=${opencode_version##* }
    if [[ "${version_number#v}" != 2.* ]]; then
        printf 'OpenCode 2 is required; found %s. Upgrade the existing installation and rerun setup.\n' "$opencode_version" >&2
        exit 1
    fi
    printf 'Using %s.\n' "$opencode_version"
    bash "$dotfiles_dir/bin/install-ori.sh"
    bash "$dotfiles_dir/bin/install-agent-notifications.sh"
fi

umask 077
if [[ "$mode" != --sync-cli-settings ]]; then
    mkdir -p -- "$config_dir/plugins" "$config_dir/agents" "$config_dir/commands" \
        "$HOME/.ori" "$HOME/.agents" "$HOME/.claude/skills"

    # An older install linked only this skill. Keep the directory if anything else is in it.
    shared_skills="$HOME/.agents/skills"
    legacy_skill="$shared_skills/process-maintenance"
    if [[ ! -L "$shared_skills" && -L "$legacy_skill" && \
          "$legacy_skill" -ef "$dotfiles_dir/codex/skills/process-maintenance" ]]; then
        if (shopt -s dotglob nullglob; entries=("$shared_skills"/*); [[ ${#entries[@]} -eq 1 ]]); then
            backup_dir=$(mktemp -d "$HOME/.agents/.dotfiles-skills.XXXXXX")
            mv -- "$shared_skills" "$backup_dir/skills"
            if ! ln -s -- "$dotfiles_dir/codex/skills" "$shared_skills"; then
                mv -- "$backup_dir/skills" "$shared_skills"
                rmdir -- "$backup_dir"
                exit 1
            fi
            rm -- "$backup_dir/skills/process-maintenance"
            rmdir -- "$backup_dir/skills" "$backup_dir"
            printf 'Linked %s -> %s\n' "$shared_skills" "$dotfiles_dir/codex/skills"
        fi
    fi
fi

for filename in "${managed_configs[@]}"; do
    source_file="$dotfiles_dir/$filename"
    case "$filename" in
        ori/*) config_file="$HOME/.ori/config.json" ;;
        codex/skills) config_file="$HOME/.agents/skills" ;;
        claude/skills/*) config_file="$HOME/.$filename" ;;
        opencode/deliberation/*) config_file="$config_dir/${filename#opencode/deliberation/}" ;;
        *) config_file="$config_dir/${filename#opencode/}" ;;
    esac

    if [[ -L "$config_file" && "$config_file" -ef "$source_file" ]]; then
        continue
    fi

    if [[ ( "$mode" == --sync-settings || "$mode" == --sync-cli-settings ) \
          && ( "$filename" == opencode/cli.json || "$filename" == ori/config.json ) \
          && -f "$config_file" && ! -L "$config_file" ]] && ! cmp -s -- "$source_file" "$config_file"; then
        sync_preferences "$config_file" "$source_file"
    fi

    if [[ ( "$filename" == opencode/skills || "$filename" == codex/skills ) \
          && -d "$config_file" && ! -L "$config_file" ]]; then
        rmdir -- "$config_file" 2>/dev/null || true
    fi
    if [[ ! -e "$config_file" && ! -L "$config_file" ]]; then
        ln -s -- "$source_file" "$config_file"
    elif [[ -f "$config_file" && ! -L "$config_file" ]] && cmp -s -- "$source_file" "$config_file"; then
        # Rename the link over an identical copy so the config is always available.
        staging_dir=$(mktemp -d "$config_dir/.dotfiles-link.XXXXXX")
        trap 'rm -f -- "$staging_dir/link"; rmdir -- "$staging_dir"' EXIT
        ln -s -- "$source_file" "$staging_dir/link"
        mv -f -- "$staging_dir/link" "$config_file"
        rmdir -- "$staging_dir"
        trap - EXIT
    else
        printf 'Keeping existing OpenCode config at %s; reconcile it with %s to enable the symlink.\n' \
            "$config_file" "$source_file" >&2
        continue
    fi

    printf 'Linked %s -> %s\n' "$config_file" "$source_file"
done
