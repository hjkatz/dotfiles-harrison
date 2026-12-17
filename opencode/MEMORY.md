# Shared OpenCode memory workflow

Use the `memory` tool to share durable engineering knowledge across sessions,
subagents, and model families.

- **Before non-trivial design, debugging, or review work:** query `memory`
  (`mode: "search"` with technical keywords, or `mode: "list"` for recent items)
  for prior decisions, constraints, and dead ends. Use `scope: "all-projects"`
  when checking for cross-repository patterns.
- **When finishing non-trivial work or a subagent task:** record durable
  outcomes with `memory` (`mode: "add"`), setting `type` (e.g., `decision`,
  `debug`, `architecture`, `constraint`) and comma-separated domain `tags`.
- **Keep memory high-signal:** store *why* a choice was made, rejected options,
  root causes, and repo-specific gotchas. Skip trivial lookups, routine edits,
  and raw logs.
- **Never store secrets or credentials** (tokens, API keys, passwords, raw
  customer PII) in `memory`.
