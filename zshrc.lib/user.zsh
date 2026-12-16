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
: ${AGENT_DSL_SOURCE_DIR:=$DOTFILES/agents/processes}
: ${AGENT_DSL_OUTPUT_DIR:=$DOTFILES/compiled/dsl}
export AI_HUMAN_NAME AI_HUMAN_NICKNAMES AI_HUMAN_WORK_EMAIL
export AI_CLAUDE_NAME AI_CLAUDE_NICKNAMES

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
