# user settings for dotfiles
# local configs are found in ~/.zshrc_local

# gitconfig
export GIT_NAME="Harrison Katz"
export GIT_EMAIL="hjatz03@gmail.com"
export GIT_ORG="hjkatz"
export GIT_GPG_SIGNINGKEY="" # set in ~/.zshrc_local
export GIT_GPG_SIGN="false" # don't sign git actions by default
export GIT_CODE_DIR="$HOME/Code"

# model/system prompt context
: ${AI_HUMAN_NAME:=Harrison}
: ${AI_HUMAN_NICKNAMES:=Harrison,Harry,Harold,Harold von Noodlebom,Noodle,Noodlebom}
: ${AI_HUMAN_WORK_EMAIL:=harrison.katz@duolingo.com}
: ${AI_CLAUDE_NAME:=Claude}
: ${AI_CLAUDE_NICKNAMES:=Claude,Claudeous,Claudie,Claude von Claudeberg,Claudito Bandito}
: ${AI_CODEX_NAME:=Codex}
: ${AI_CONTEXT_CODEX_ROOT:=$DOTFILES/codex}
: ${AI_CONTEXT_CLAUDE_ROOT:=$DOTFILES/claude}
: ${AI_CONTEXT_SHARED_DSL_ROOT:=$DOTFILES/claude}
: ${AI_CONTEXT_COMPILED_DSL_ROOT:=$DOTFILES/compiled/dsl}
: ${AI_CONTEXT_CODEX_MAIN_PROCESS:=$DOTFILES/compiled/dsl/main_processes.md}
: ${AI_CONTEXT_CODEX_PROCESS_MAINTENANCE:=$DOTFILES/compiled/dsl/claude_processes.md}
: ${AI_CONTEXT_CODEX_LANGUAGE_TOOLING:=$DOTFILES/compiled/dsl}
export AI_HUMAN_NAME AI_HUMAN_NICKNAMES AI_HUMAN_WORK_EMAIL
export AI_CLAUDE_NAME AI_CLAUDE_NICKNAMES AI_CODEX_NAME
export AI_CONTEXT_CODEX_ROOT AI_CONTEXT_CLAUDE_ROOT AI_CONTEXT_SHARED_DSL_ROOT
export AI_CONTEXT_COMPILED_DSL_ROOT AI_CONTEXT_CODEX_MAIN_PROCESS
export AI_CONTEXT_CODEX_LANGUAGE_TOOLING AI_CONTEXT_CODEX_PROCESS_MAINTENANCE

function dotfiles_sync_model_prompt_aliases() {
    export CLAUDE_HUMAN_NAME="$AI_HUMAN_NAME"
    export CLAUDE_HUMAN_NICKNAMES="$AI_HUMAN_NICKNAMES"
    export CLAUDE_HUMAN_EMAIL="$AI_HUMAN_WORK_EMAIL"
    export CLAUDE_CLAUDE_NAME="$AI_CLAUDE_NAME"
    export CLAUDE_CLAUDE_NICKNAMES="$AI_CLAUDE_NICKNAMES"
}

dotfiles_sync_model_prompt_aliases

# how long in seconds to wait between update checks
UPDATE_CHECK_INTERVAL_SECONDS=86400
