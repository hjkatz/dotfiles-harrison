import { Plugin } from "@opencode/plugin/tui"
import { basename } from "node:path"

const suppressedErrorTypes = new Set([
  "provider.free-limit",
  "provider.go-limit",
  "provider.go-access",
])

function isInternalSession(session) {
  if (!session) return false
  if (session.title === "opencode-mem-capture") return true
  if (session.agent === "opencode-mem-structured") return true
  if (session.metadata && Object.keys(session.metadata).some((key) => key.startsWith("opencode-mem"))) {
    return true
  }
  return false
}

function formatTitle(prefix, session) {
  const name = session?.title?.trim() || "OpenCode"
  const agent = session?.agent?.trim()
  return agent ? `${prefix} ${name} (${agent})` : `${prefix} ${name}`
}

function formatMessage(session, text) {
  const directory = session?.location?.directory
  const project = directory ? basename(directory) : ""
  return project ? `${project} · ${text}` : text
}

export default Plugin.define({
  id: "dotfiles.notifications",
  setup(context) {
    const failed = new Set()
    const completed = new Set()
    const pendingForms = new Set()

    function reset(sessionID) {
      failed.delete(sessionID)
      completed.delete(sessionID)
    }

    function hasRunningChild(sessionID) {
      return context.data.session
        .family(sessionID)
        .some(
          (id) =>
            id !== sessionID &&
            context.data.session.get(id)?.parentID === sessionID &&
            context.data.session.status(id) === "running",
        )
    }

    function notify(sessionID, prefix, text) {
      const session = sessionID ? context.data.session.get(sessionID) : undefined
      if (session?.parentID !== undefined || isInternalSession(session)) return
      void context.attention.notify({
        title: formatTitle(prefix, session),
        message: formatMessage(session, text),
        notification: { when: "blurred" },
        sound: false,
      })
    }

    const unsubscribers = [
      context.data.on("session.execution.started", (event) => {
        reset(event.data.sessionID)
      }),
      context.data.on("session.execution.succeeded", (event) => {
        const sessionID = event.data.sessionID
        const session = context.data.session.get(sessionID)
        if (!session?.parentID && hasRunningChild(sessionID)) return
        if (completed.has(sessionID)) return
        completed.add(sessionID)
        if (failed.delete(sessionID)) return
        notify(sessionID, "✅", "Task complete")
      }),
      context.data.on("session.execution.interrupted", (event) => {
        completed.add(event.data.sessionID)
        failed.delete(event.data.sessionID)
      }),
      context.data.on("session.execution.failed", (event) => {
        const sessionID = event.data.sessionID
        if (completed.has(sessionID) || failed.has(sessionID)) return
        failed.add(sessionID)
        completed.add(sessionID)
        const error = event.data.error
        if (!suppressedErrorTypes.has(error?.type)) {
          const detail = error?.message?.trim() || "Session failed"
          notify(sessionID, "❌", detail)
          context.ui.toast.show({
            sessionID,
            title: "Session failed",
            message: detail,
            variant: "error",
          })
        }
      }),
      context.data.on("form.created", (event) => {
        const form = event.data.form
        if (pendingForms.has(form.id)) return
        pendingForms.add(form.id)
        const detail = form.title?.trim() || "Input needs response"
        notify(form.sessionID, "❓", detail)
      }),
      context.data.on("form.replied", (event) => {
        pendingForms.delete(event.data.id)
      }),
      context.data.on("form.cancelled", (event) => {
        pendingForms.delete(event.data.id)
      }),
    ]

    return () => {
      for (const stop of unsubscribers.reverse()) stop()
    }
  },
})
