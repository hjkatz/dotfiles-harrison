import { Plugin } from "@opencode/plugin/tui"
import { readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

const sessionFlags = new Set(["--continue", "-c", "--session", "-s", "--prompt", "-p"])
let opened = false

function inheritsSessionLocation() {
  const configHome = process.env.XDG_CONFIG_HOME || join(homedir(), ".config")
  const configDir = process.env.OPENCODE_CONFIG_DIR || join(configHome, "opencode")

  try {
    const inline = JSON.parse(process.env.OPENCODE_CLI_CONFIG_CONTENT || "{}")?.session?.new_location
    if (inline === "inherit" || inline === "launch") return inline === "inherit"

    const preferences = JSON.parse(readFileSync(join(configDir, "cli.json"), "utf8"))
    return preferences?.session?.new_location === "inherit"
  } catch {
    return false
  }
}

export default Plugin.define({
  id: "dotfiles.session-preferences",
  setup(context) {
    let creatingSession = false

    context.keymap.layer(() => ({
      mode: "global",
      priority: 10,
      commands: [
        {
          id: "session.new",
          title: "New named session",
          group: "Session",
          palette: true,
          slash: { name: "new", arguments: true },
          async run(input) {
            if (creatingSession) return
            creatingSession = true
            const previousRoute = context.ui.router.current()

            try {
              const title = input?.trim() || (await context.ui.dialog.prompt({
                title: "New session title",
                placeholder: "Enter a title",
              }))?.trim()
              if (!title) return

              const previousSession = previousRoute.type === "session"
                ? context.data.session.get(previousRoute.sessionID)
                : undefined
              const model = context.ui.model.current()
              const location = (inheritsSessionLocation() ? previousSession?.location : undefined)
                ?? context.data.location.default()

              const session = await context.client.session.create({
                title,
                location: { directory: location.directory },
                agent: previousSession?.agent,
                model: model && { providerID: model.providerID, id: model.modelID, variant: model.variant },
              })
              context.ui.router.navigate({ type: "session", sessionID: session.id })
            } catch {
              context.ui.toast.show({ variant: "error", message: "Could not create the session." })
            } finally {
              creatingSession = false
            }
          },
        },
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
