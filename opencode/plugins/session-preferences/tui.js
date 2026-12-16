import { Plugin } from "@opencode/plugin/tui"

const sessionFlags = new Set(["--continue", "-c", "--session", "-s", "--prompt", "-p"])
let opened = false

export default Plugin.define({
  id: "dotfiles.session-preferences",
  setup(context) {
    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "dotfiles.session.close",
          title: "Close current session",
          group: "Session",
          palette: true,
          slash: { name: "close" },
          enabled: () => context.ui.router.current().type === "session",
          run() {
            if (context.ui.tabs.enabled()) {
              context.ui.tabs.close()
            } else {
              context.ui.router.navigate({ type: "home" })
            }
          },
        },
      ],
    }))

    if (opened || process.argv.slice(2).some((arg) => sessionFlags.has(arg.split("=", 1)[0]))) return

    // Dispatch after setup so OpenCode's session commands are registered.
    const startup = setTimeout(() => {
      if (opened || context.ui.router.current().type !== "home") return
      opened = true
      context.keymap.dispatch("session.list")
    }, 0)
    return () => clearTimeout(startup)
  },
})
