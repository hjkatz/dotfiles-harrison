#!/usr/bin/env bash
set -euo pipefail

version="v1.51.6"
release_base="https://github.com/777genius/agent-notifications/releases/download/$version"
notifier_zip_sha="a121b0ca9806cd09f7d35fabbc8620be065d83e1b1c3af13b00d0e3af61dae37"

verify_sha256() {
    local file="$1" expected="$2" actual
    if command -v shasum >/dev/null 2>&1; then
        actual=$(shasum -a 256 -- "$file" | awk '{print $1}')
    elif command -v sha256sum >/dev/null 2>&1; then
        actual=$(sha256sum -- "$file" | awk '{print $1}')
    else
        printf 'Neither shasum nor sha256sum is available to verify %s.\n' "$file" >&2
        return 1
    fi
    [[ "$actual" == "$expected" ]]
}

os=$(uname -s)
arch=$(uname -m)
case "$arch" in
    arm64|aarch64) arch="arm64" ;;
    x86_64|amd64) arch="amd64" ;;
    *)
        printf 'Skipping Agent Notifications: unsupported architecture %s.\n' "$arch" >&2
        exit 0
        ;;
esac

case "$os" in
    Darwin)
        platform="darwin"
        control_root="$HOME/Library/Application Support/agent-notifications"
        if [[ "$arch" == "arm64" ]]; then
            binary_sha="09ac131bb4e82e8d04d4e05e81b656f5ad76dc111ab6cdc037de18826927d04b"
        else
            binary_sha="aca01328ed4045d7d3d3fbdf1b24b93d436da42fb5facc5764550fc8067e1f52"
        fi
        ;;
    Linux)
        platform="linux"
        control_root="${XDG_CONFIG_HOME:-$HOME/.config}/agent-notifications"
        if [[ "$arch" == "arm64" ]]; then
            binary_sha="0f92b92d20a823bd24f06008710d6d1650d751e4cccb74a1385015ccc1d49661"
        else
            binary_sha="c746d111b7654d0044bd85145dde3f9ca7b4be5a3946f32accac2c60d4fdc8a9"
        fi
        ;;
    *)
        printf 'Skipping Agent Notifications: unsupported OS %s.\n' "$os" >&2
        exit 0
        ;;
esac

binary_name="claude-notifications-$platform-$arch"
managed_binary="$control_root/runtime/$binary_name"
config_dir="${OPENCODE_CONFIG_DIR:-${XDG_CONFIG_HOME:-$HOME/.config}/opencode}"

install_needed=true
if [[ -x "$managed_binary" ]] && "$managed_binary" config inspect --target opencode --control-root "$control_root" --json >/dev/null 2>&1; then
    install_needed=false
fi

if [[ "$install_needed" == true ]]; then
    stage=$(mktemp -d "${TMPDIR:-/tmp}/agent-notifications.XXXXXX")
    trap 'rm -rf -- "$stage"' EXIT

    curl -fsSL --proto '=https' --proto-redir '=https' --retry 2 \
        -o "$stage/$binary_name" "$release_base/$binary_name"
    verify_sha256 "$stage/$binary_name" "$binary_sha"
    chmod 700 "$stage/$binary_name"

    install_args=(
        setup-opencode install
        --binary "$stage/$binary_name"
        --control-root "$control_root"
        --runtime-root "$control_root/runtime"
        --opencode-config-dir "$config_dir"
        --desktop
    )

    if [[ "$platform" == "darwin" ]]; then
        curl -fsSL --proto '=https' --proto-redir '=https' --retry 2 \
            -o "$stage/ClaudeNotifier.app.zip" "$release_base/ClaudeNotifier.app.zip"
        verify_sha256 "$stage/ClaudeNotifier.app.zip" "$notifier_zip_sha"
        ditto -x -k "$stage/ClaudeNotifier.app.zip" "$stage"
        codesign --verify --strict --deep "$stage/ClaudeNotifier.app"
        install_args+=(--native-app "$stage/ClaudeNotifier.app")
    fi

    "$stage/$binary_name" "${install_args[@]}"
fi

if ! command -v jq >/dev/null 2>&1; then
    printf 'Skipping Agent Notifications policy sync: jq is not installed.\n' >&2
    exit 0
fi

# Apply dotfiles notification defaults idempotently (silent banners; no permission noise).
inspection=$("$managed_binary" config inspect --target opencode --control-root "$control_root" --json)
policy_path=$(printf '%s' "$inspection" | jq -r '.selection.path')
revision=$(printf '%s' "$inspection" | jq -r '.revision')

if ! jq -e '
    .statuses.permission_request.enabled == false
    and .statuses.task_complete.enabled == true
    and .statuses.question.enabled == true
    and .statuses.opencode_error.enabled == true
    and .notifications.desktop.sound == false
    and .notifications.desktop.systemSound == false
    and .notifications.webhook.enabled == false
' "$policy_path" >/dev/null 2>&1; then
    printf '%s\n' '{
      "set": {
        "/statuses/permission_request/enabled": false,
        "/statuses/task_complete/enabled": true,
        "/statuses/question/enabled": true,
        "/statuses/opencode_error/enabled": true,
        "/notifications/desktop/sound": false,
        "/notifications/desktop/systemSound": false,
        "/notifications/webhook/enabled": false
      }
    }' | "$managed_binary" config edit --target opencode --control-root "$control_root" --stdin --expect-revision "$revision" >/dev/null
    printf 'Updated Agent Notifications policy for OpenCode.\n'
else
    printf 'Agent Notifications is installed and configured.\n'
fi

if [[ "$platform" == "darwin" ]]; then
    perm_status=$("$managed_binary" setup-opencode permission-status --control-root "$control_root" 2>&1 || true)
    if [[ "$perm_status" != *allowed* ]]; then
        printf 'Allow ClaudeNotifier in System Settings -> Notifications to see macOS banners.\n'
    fi
fi
