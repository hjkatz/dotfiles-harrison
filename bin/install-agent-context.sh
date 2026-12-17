#!/usr/bin/env bash
# Install, inspect, or remove dotfiles-managed agent instructions and skills.
set -euo pipefail

dotfiles_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
mode=${1:-install}
case "$mode" in
    install|--check|--status|--uninstall) ;;
    *) printf 'Usage: %s [--check|--status|--uninstall]\n' "$0" >&2; exit 2 ;;
esac

umask 077
if [[ "$mode" == install ]]; then
    DOTFILES="$dotfiles_dir" "$dotfiles_dir/bin/compile-model-context" AGENTS.md CLAUDE.md
fi

check_failed=0
manage_link() {
    local target="$1" source="$2" legacy="${3:-}" link_target='' owned=false
    if [[ -L "$target" ]]; then
        link_target=$(readlink "$target")
        # The old destination can already be missing after updating the checkout.
        if [[ "$link_target" == "$source" || "$target" -ef "$source" || "$link_target" == "$legacy" ]]; then
            owned=true
        fi
    fi

    case "$mode" in
        --uninstall)
            if [[ "$owned" == true ]]; then
                rm -- "$target"
                printf 'Removed %s\n' "$target"
            fi
            ;;
        --check|--status)
            if [[ "$owned" == true && "$target" -ef "$source" ]]; then
                [[ "$mode" == --check ]] || printf 'Linked %s -> %s\n' "$target" "$link_target"
            else
                printf 'Missing or unmanaged link: %s (expected %s)\n' "$target" "$source" >&2
                check_failed=1
            fi
            ;;
        install)
            if [[ "$owned" == true && "$target" -ef "$source" ]]; then
                return 0
            fi
            if [[ "$owned" == true ]]; then
                ln -sfn -- "$source" "$target"
            elif [[ ! -e "$target" && ! -L "$target" ]]; then
                mkdir -p -- "${target%/*}"
                if ! ln -sn -- "$source" "$target" && [[ ! -L "$target" || ! "$target" -ef "$source" ]]; then
                    return 1
                fi
            else
                printf 'Keeping existing %s; expected a link to %s\n' "$target" "$source" >&2
                return 0
            fi
            printf 'Linked %s -> %s\n' "$target" "$source"
            ;;
    esac
}

claude_dir=${CLAUDE_CONFIG_DIR:-$HOME/.claude}
codex_dir=${CODEX_HOME:-$HOME/.codex}
manage_link "$HOME/.agents/dotfiles/AGENTS.md" "$dotfiles_dir/compiled/AGENTS.md"
manage_link "$codex_dir/AGENTS.md" "$dotfiles_dir/compiled/AGENTS.md" "$dotfiles_dir/codex/AGENTS.md"
manage_link "$claude_dir/CLAUDE.md" "$dotfiles_dir/compiled/CLAUDE.md"

legacy_reload_command="$claude_dir/commands/reload-dsl.md"
if [[ "$mode" == install && -L "$legacy_reload_command" ]]; then
    legacy_source=$(readlink "$legacy_reload_command")
    if [[ "$legacy_source" == /*/claude/commands/reload-dsl.md && \
          "${legacy_source%/claude/commands/reload-dsl.md}" -ef "$dotfiles_dir" ]]; then
        rm -- "$legacy_reload_command"
        printf 'Removed retired command link %s\n' "$legacy_reload_command"
    fi
fi

shared_skills="$HOME/.agents/skills"
legacy_skills="$dotfiles_dir/codex/skills"
portable_skills="$dotfiles_dir/agents/skills"

if [[ "$mode" == install && -L "$shared_skills" && $(readlink "$shared_skills") == "$legacy_skills" ]]; then
    shopt -s dotglob nullglob
    legacy_entries=("$legacy_skills"/*)
    shopt -u dotglob nullglob
    if [[ ${#legacy_entries[@]} -gt 0 ]]; then
        # Skill installers used to write into the checkout through this link.
        # Keep any local entries visible while moving the managed skills.
        staging_dir=$(mktemp -d "$HOME/.agents/.dotfiles-skills.XXXXXX")
        mkdir -- "$staging_dir/skills"
        for entry in "${legacy_entries[@]}"; do
            ln -s -- "$entry" "$staging_dir/skills/${entry##*/}"
        done
        mv -- "$shared_skills" "$staging_dir/previous"
        if ! mv -- "$staging_dir/skills" "$shared_skills"; then
            mv -- "$staging_dir/previous" "$shared_skills"
            exit 1
        fi
        rm -- "$staging_dir/previous"
        rmdir -- "$staging_dir"
        printf 'Preserved local skills in %s\n' "$shared_skills"
    fi
fi

if [[ -d "$shared_skills" && ! -L "$shared_skills" ]]; then
    # An existing directory can hold local skills alongside individual dotfiles links.
    link_shared_individually=true
else
    link_shared_individually=false
    manage_link "$shared_skills" "$portable_skills" "$legacy_skills"
fi

for skill in "$portable_skills"/*; do
    [[ -f "$skill/SKILL.md" ]] || continue
    name=${skill##*/}
    if [[ "$link_shared_individually" == true ]]; then
        manage_link "$shared_skills/$name" "$skill" "$legacy_skills/$name"
    fi
    if [[ "$name" != [sS][yY][nN][cC][eE][dD] ]]; then
        manage_link "$claude_dir/skills/$name" "$skill" "$dotfiles_dir/claude/skills/$name"
    fi
done

if [[ "$mode" == --check ]]; then
    exit "$check_failed"
fi
