import { Plugin } from "@opencode/plugin/tui"
import { execFile } from "node:child_process"
import { lstatSync, readlinkSync, realpathSync, watch } from "node:fs"
import { homedir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

export default Plugin.define({
  id: "dotfiles.settings-sync",
  setup(context) {
    const pluginFile = realpathSync(fileURLToPath(import.meta.url))
    const dotfilesDir = resolve(dirname(pluginFile), "../../..")
    const installer = join(dotfilesDir, "bin", "install-opencode.sh")
    const configDir = resolve(
      process.env.OPENCODE_CONFIG_DIR || join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "opencode"),
    )
    const syncOptions = { cwd: dotfilesDir, env: { ...process.env, OPENCODE_CONFIG_DIR: configDir } }
    const cliConfig = join(configDir, "cli.json")
    const repoConfig = join(dotfilesDir, "opencode", "cli.json")
    let managed = false
    let syncing = false
    let pending = false
    let disposed = false

    function showSyncError() {
      context.ui.toast.show({
        variant: "error",
        message: "Could not sync terminal settings to dotfiles. Run make sync-opencode-settings for details.",
      })
    }

    function syncSettings() {
      if (disposed) return

      const config = lstatSync(cliConfig, { throwIfNoEntry: false })
      // OpenCode saves by replacing the link. Restoring the link also triggers a rename event.
      if (config?.isSymbolicLink()) {
        managed = resolve(configDir, readlinkSync(cliConfig)) === repoConfig
        return
      }
      if (!managed || !config?.isFile()) return
      if (syncing) {
        pending = true
        return
      }

      syncing = true
      execFile("/bin/bash", [installer, "--sync-cli-settings"], syncOptions, (error) => {
        syncing = false
        if (disposed) return
        if (error) showSyncError()
        if (pending) {
          pending = false
          syncSettings()
        }
      })
    }

    const watcher = watch(configDir, { persistent: false }, (event, filename) => {
      if (event === "rename" && filename === "cli.json") syncSettings()
    })
    watcher.on("error", showSyncError)
    syncSettings()

    return () => {
      disposed = true
      watcher.close()
    }
  },
})
