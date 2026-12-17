import { Plugin } from "@opencode/plugin/tui"
import { readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { For, Show, createEffect, createMemo, createSignal } from "solid-js"

const sessionFlags = new Set(["--continue", "-c", "--session", "-s", "--prompt", "-p"])
const spinnerFrames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]
const ARCHIVED_LIMIT = 35
const EXPIRED_AFTER_MS = 30 * 24 * 60 * 60 * 1000
const MAX_ARCHIVED_PAGES = 5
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

function truncate(text: string, maxLength: number) {
  if (text.length <= maxLength) return text
  return `${text.slice(0, Math.max(1, maxLength - 1))}…`
}

type SessionTime = {
  created?: number
  updated?: number
  busy?: number
  idle?: number
  viewed?: number
  archived?: number
}

type SessionSummary = {
  id: string
  title?: string
  agent?: string
  metadata?: Record<string, unknown>
  time?: SessionTime
  location?: { directory: string }
}

function isInternalSession(session: SessionSummary | undefined) {
  if (!session) return false
  if (session.title === "opencode-mem-capture") return true
  if (session.agent === "opencode-mem-structured") return true
  if (session.metadata && Object.keys(session.metadata).some((key) => key.startsWith("opencode-mem"))) {
    return true
  }
  return false
}

function lastSessionEventTime(session: SessionSummary): number | undefined {
  const time = session.time
  if (!time) return undefined
  if (typeof time.idle === "number") return time.idle
  if (typeof time.busy === "number") return time.busy
  if (typeof time.updated === "number" && time.updated !== time.archived) return time.updated
  return time.created ?? time.updated
}

function formatAge(timestampMs: number | undefined, nowMs: number) {
  if (typeof timestampMs !== "number" || !Number.isFinite(timestampMs)) return ""
  const diffMs = Math.max(0, nowMs - timestampMs)
  const minutes = Math.floor(diffMs / 60_000)
  if (minutes < 1) return "<1m"
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 60) return `${days}d`
  const months = Math.floor(days / 30)
  if (months < 24) return `${months}mo`
  return `${Math.floor(days / 365)}y`
}

function isExpiredArchive(session: SessionSummary, nowMs: number) {
  const lastEvent = lastSessionEventTime(session)
  if (typeof lastEvent !== "number" || !Number.isFinite(lastEvent)) return false
  return nowMs - lastEvent > EXPIRED_AFTER_MS
}

export default Plugin.define({
  id: "dotfiles.session-preferences",
  setup(context) {
    let creatingSession = false
    let refreshTimer: ReturnType<typeof setTimeout> | undefined
    let spinnerTimer: ReturnType<typeof setInterval> | undefined
    let disposed = false

    const [pins, updatePins] = context.storage.store<{ ids: string[] }>("pins", {
      initial: { ids: [] },
    })
    const [unarchived, setUnarchived] = createSignal<SessionSummary[]>([])
    const [allArchived, setAllArchived] = createSignal<SessionSummary[]>([])
    const [archivedOpen, setArchivedOpen] = createSignal(false)
    const [expiredOpen, setExpiredOpen] = createSignal(false)
    const [unread, setUnread] = createSignal<Set<string>>(new Set())
    const [failed, setFailed] = createSignal<Set<string>>(new Set())
    const [spinnerTick, setSpinnerTick] = createSignal(0)
    const [nowMs, setNowMs] = createSignal(Date.now())

    function currentRootSessionID() {
      const route = context.ui.router.current()
      if (route.type !== "session") return undefined
      return context.data.session.root(route.sessionID)
    }

    function markUnread(sessionID: string) {
      const rootID = context.data.session.root(sessionID)
      if (rootID === currentRootSessionID()) return
      if (isInternalSession(context.data.session.get(rootID))) return
      setUnread((prev) => {
        if (prev.has(rootID)) return prev
        const next = new Set(prev)
        next.add(rootID)
        return next
      })
    }

    function clearUnread(sessionID: string) {
      const rootID = context.data.session.root(sessionID)
      setUnread((prev) => {
        if (!prev.has(rootID)) return prev
        const next = new Set(prev)
        next.delete(rootID)
        return next
      })
    }

    function markFailed(sessionID: string) {
      const rootID = context.data.session.root(sessionID)
      if (isInternalSession(context.data.session.get(rootID))) return
      setFailed((prev) => {
        if (prev.has(rootID)) return prev
        const next = new Set(prev)
        next.add(rootID)
        return next
      })
    }

    function clearFailed(sessionID: string) {
      const rootID = context.data.session.root(sessionID)
      setFailed((prev) => {
        if (!prev.has(rootID)) return prev
        const next = new Set(prev)
        next.delete(rootID)
        return next
      })
    }

    function familyIDs(rootID: string) {
      const family = context.data.session.family(rootID)
      return family.length > 0 ? family : [rootID]
    }

    function isSessionRunning(rootID: string) {
      return familyIDs(rootID).some((id) => context.data.session.status(id) === "running")
    }

    function needsAttention(rootID: string) {
      return familyIDs(rootID).some((id) => {
        const permissions = context.data.session.permission.list(id) ?? []
        const forms = context.data.session.form.list(id) ?? []
        return permissions.length > 0 || forms.length > 0
      })
    }

    function syncSpinnerTimer() {
      if (disposed) return
      const anyRunning = unarchived().some((session) => isSessionRunning(session.id))
      if (anyRunning && !spinnerTimer) {
        spinnerTimer = setInterval(() => {
          if (disposed) return
          if (!unarchived().some((session) => isSessionRunning(session.id))) {
            clearInterval(spinnerTimer)
            spinnerTimer = undefined
            return
          }
          setSpinnerTick((tick) => (tick + 1) % spinnerFrames.length)
        }, 120)
      } else if (!anyRunning && spinnerTimer) {
        clearInterval(spinnerTimer)
        spinnerTimer = undefined
      }
    }

    async function fetchArchivedPages(): Promise<SessionSummary[]> {
      const collected: SessionSummary[] = []
      let cursor: string | undefined
      for (let page = 0; page < MAX_ARCHIVED_PAGES; page++) {
        const result = await context.client.session.list({
          archived: true,
          parentID: null,
          limit: 100,
          order: "desc",
          ...(cursor ? { cursor } : {}),
        })
        if (disposed) return collected
        const items = result?.data ?? []
        collected.push(...items)
        const nextCursor = result?.cursor?.next
        if (!nextCursor || items.length === 0) break
        cursor = nextCursor
      }
      return collected.filter((session) => !isInternalSession(session))
    }

    async function refreshSessions() {
      if (disposed) return
      try {
        const [activeResult, archivedList] = await Promise.all([
          context.client.session.list({
            archived: false,
            parentID: null,
            limit: 100,
            order: "desc",
          }),
          fetchArchivedPages(),
        ])
        if (disposed) return
        setNowMs(Date.now())
        setUnarchived((activeResult?.data ?? []).filter((session) => !isInternalSession(session)))
        setAllArchived(archivedList)
        syncSpinnerTimer()
      } catch {
        // Ignore transient disconnect errors; next session event will refresh.
      }
    }

    function scheduleRefresh() {
      if (disposed) return
      if (refreshTimer) clearTimeout(refreshTimer)
      refreshTimer = setTimeout(() => {
        refreshTimer = undefined
        void refreshSessions()
      }, 120)
    }

    const pinnedSessions = createMemo(() => {
      const byID = new Map(unarchived().map((session) => [session.id, session]))
      return pins.ids
        .map((id) => byID.get(id))
        .filter((session): session is SessionSummary => session !== undefined)
    })

    const activeSessions = createMemo(() => {
      const pinnedSet = new Set(pins.ids)
      return unarchived().filter((session) => !pinnedSet.has(session.id))
    })

    const recentArchivedSessions = createMemo(() => {
      const now = nowMs()
      return allArchived().filter((session) => !isExpiredArchive(session, now))
    })

    const visibleArchivedSessions = createMemo(() =>
      recentArchivedSessions().slice(0, ARCHIVED_LIMIT),
    )

    const archivedCountLabel = createMemo(() =>
      recentArchivedSessions().length > ARCHIVED_LIMIT
        ? `(${ARCHIVED_LIMIT}+)`
        : `(${recentArchivedSessions().length})`,
    )

    const expiredSessions = createMemo(() => {
      const now = nowMs()
      return allArchived().filter((session) => isExpiredArchive(session, now))
    })

    const visibleExpiredSessions = createMemo(() =>
      expiredSessions().slice(0, ARCHIVED_LIMIT),
    )

    const expiredCountLabel = createMemo(() =>
      expiredSessions().length > ARCHIVED_LIMIT
        ? `(${ARCHIVED_LIMIT}+)`
        : `(${expiredSessions().length})`,
    )

    function openSession(sessionID: string) {
      clearUnread(sessionID)
      clearFailed(sessionID)
      context.ui.router.navigate({ type: "session", sessionID })
      if (context.ui.tabs.enabled()) {
        context.ui.tabs.focus(sessionID)
      }
    }

    async function createNamedSession(input?: string) {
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
        openSession(session.id)
        void refreshSessions()
      } catch {
        context.ui.toast.show({ variant: "error", message: "Could not create the session." })
      } finally {
        creatingSession = false
      }
    }

    async function togglePin(targetID?: string) {
      const rootID = targetID ? context.data.session.root(targetID) : currentRootSessionID()
      if (!rootID) return
      const live = context.data.session.get(rootID) ?? unarchived().find((s) => s.id === rootID)
      const title = live?.title?.trim() || rootID
      const alreadyPinned = pins.ids.includes(rootID)

      try {
        await updatePins((draft) => {
          if (alreadyPinned) {
            draft.ids = draft.ids.filter((id) => id !== rootID)
          } else {
            draft.ids = [rootID, ...draft.ids.filter((id) => id !== rootID)]
          }
        })
        context.ui.toast.show({
          variant: "info",
          message: alreadyPinned ? `Unpinned session: ${title}` : `Pinned session: ${title}`,
        })
      } catch {
        context.ui.toast.show({ variant: "error", message: "Could not update pinned sessions." })
      }
    }

    async function archiveSession(targetID?: string) {
      const rootID = targetID ? context.data.session.root(targetID) : currentRootSessionID()
      if (!rootID) return
      const live = context.data.session.get(rootID) ?? unarchived().find((s) => s.id === rootID)
      const title = live?.title?.trim() || rootID
      const isCurrent = currentRootSessionID() === rootID

      try {
        await context.client.session.update({ sessionID: rootID, archived: true })
        clearUnread(rootID)
        clearFailed(rootID)
        if (pins.ids.includes(rootID)) {
          await updatePins((draft) => {
            draft.ids = draft.ids.filter((id) => id !== rootID)
          })
        }
        if (context.ui.tabs.enabled()) {
          context.ui.tabs.close(rootID)
        } else if (isCurrent) {
          const next = [...pinnedSessions(), ...activeSessions()].find((s) => s.id !== rootID)
          if (next) {
            context.ui.router.navigate({ type: "session", sessionID: next.id })
          } else {
            context.ui.router.navigate({ type: "home" })
          }
        }
        void refreshSessions()
        context.ui.toast.show({ variant: "info", message: `Archived session: ${title}` })
      } catch {
        context.ui.toast.show({ variant: "error", message: "Could not archive the session." })
      }
    }

    async function restoreSession(sessionID: string) {
      try {
        await context.client.session.update({ sessionID, archived: false })
        await context.data.session.sync(sessionID).catch(() => undefined)
        openSession(sessionID)
        void refreshSessions()
      } catch {
        context.ui.toast.show({ variant: "error", message: "Could not restore the session." })
      }
    }

    async function openArchivedPicker() {
      try {
        const sessions = await fetchArchivedPages()
        if (sessions.length === 0) {
          context.ui.toast.show({ variant: "info", message: "No archived sessions." })
          return
        }

        const now = Date.now()
        const options = sessions.map((session) => {
          const age = formatAge(lastSessionEventTime(session), now)
          const path = session.location?.directory
            ? context.ui.format.path(session.location.directory)
            : ""
          const description = [age, path].filter(Boolean).join(" · ")
          return {
            title: session.title?.trim() || session.id,
            description: description || undefined,
            value: session.id,
          }
        })

        const selected = await context.ui.dialog.select({
          title: "Archived sessions",
          options,
          search(query, items) {
            const needle = query.trim().toLowerCase()
            if (!needle) return items
            return items.filter(
              (item) =>
                item.title.toLowerCase().includes(needle) ||
                (item.description?.toLowerCase().includes(needle) ?? false),
            )
          },
        })
        if (!selected) return

        await restoreSession(selected)
      } catch {
        context.ui.toast.show({ variant: "error", message: "Could not load archived sessions." })
      }
    }

    function SessionRow(props: {
      session: SessionSummary
      currentSessionID: string
      pinned?: boolean
      isArchived?: boolean
    }) {
      const theme = () => context.theme
      const isCurrent = () => context.data.session.root(props.currentSessionID) === props.session.id
      const isRunning = () => !props.isArchived && isSessionRunning(props.session.id)
      const hasAttention = () => !props.isArchived && needsAttention(props.session.id)
      const isFailed = () => !props.isArchived && failed().has(props.session.id)
      const isReady = () => !props.isArchived && unread().has(props.session.id)

      const ageText = () =>
        props.isArchived ? formatAge(lastSessionEventTime(props.session), nowMs()) : ""

      const titleText = () => {
        const liveTitle = context.data.session.get(props.session.id)?.title
        const raw = liveTitle?.trim() || props.session.title?.trim() || props.session.id
        return truncate(raw, props.isArchived ? 24 : 25)
      }

      const stateIcon = () => {
        const t = theme()
        if (isCurrent()) {
          return { glyph: "▸ ", color: t.text.feedback?.success?.base ?? t.text.base, bold: true }
        }
        if (isFailed()) {
          return { glyph: "✗ ", color: t.text.feedback?.error?.base ?? t.text.base, bold: true }
        }
        if (hasAttention()) {
          return { glyph: "! ", color: t.text.feedback?.warning?.base ?? t.text.base, bold: true }
        }
        if (isRunning()) {
          return {
            glyph: `${spinnerFrames[spinnerTick()]} `,
            color: t.text.feedback?.info?.base ?? t.text.base,
            bold: false,
          }
        }
        if (isReady()) {
          return { glyph: "✓ ", color: t.text.feedback?.success?.base ?? t.text.base, bold: true }
        }
        return { glyph: "  ", color: t.text.faint ?? t.text.muted, bold: false }
      }

      const titleColor = () => {
        const t = theme()
        if (isCurrent()) return t.text.feedback?.success?.base ?? t.text.base
        if (props.isArchived) return t.text.faint ?? t.text.muted
        if (isReady()) return t.text.base
        return t.text.muted
      }

      return (
        <box
          flexDirection="row"
          justifyContent="space-between"
          gap={1}
          backgroundColor={isCurrent() ? theme().background?.raised?.high : undefined}
        >
          <box
            flexGrow={1}
            minWidth={0}
            onMouseDown={() => {
              if (props.isArchived) {
                void restoreSession(props.session.id)
              } else {
                openSession(props.session.id)
              }
            }}
          >
            <text fg={titleColor()}>
              <span style={{ fg: stateIcon().color }}>
                <Show when={stateIcon().bold} fallback={stateIcon().glyph}>
                  <b>{stateIcon().glyph}</b>
                </Show>
              </span>
              <Show when={isCurrent()} fallback={titleText()}>
                <b>{titleText()}</b>
              </Show>
            </text>
          </box>
          <Show
            when={!props.isArchived}
            fallback={
              <Show when={ageText().length > 0}>
                <text fg={theme().text.faint ?? theme().text.muted} flexShrink={0}>
                  {ageText()}
                </text>
              </Show>
            }
          >
            <box flexDirection="row" gap={1} flexShrink={0}>
              <text
                fg={
                  props.pinned
                    ? (theme().text.feedback?.warning?.base ?? theme().text.base)
                    : (theme().text.faint ?? theme().text.muted)
                }
                onMouseDown={(event: { stopPropagation?: () => void }) => {
                  event?.stopPropagation?.()
                  void togglePin(props.session.id)
                }}
              >
                {props.pinned ? "★" : "☆"}
              </text>
              <text
                fg={theme().text.feedback?.error?.base ?? theme().text.muted}
                onMouseDown={(event: { stopPropagation?: () => void }) => {
                  event?.stopPropagation?.()
                  void archiveSession(props.session.id)
                }}
              >
                ×
              </text>
            </box>
          </Show>
        </box>
      )
    }

    function SessionsPanel(props: { currentSessionID: string }) {
      const theme = () => context.theme
      const infoColor = () => theme().text.feedback?.info?.base ?? theme().text.base
      const warningColor = () => theme().text.feedback?.warning?.base ?? theme().text.base
      const faintColor = () => theme().text.faint ?? theme().text.muted

      createEffect(() => {
        const currentRoot = context.data.session.root(props.currentSessionID)
        clearUnread(currentRoot)
        clearFailed(currentRoot)
      })

      return (
        <box flexDirection="column" gap={1}>
          <box
            flexDirection="row"
            onMouseDown={() => {
              void createNamedSession()
            }}
          >
            <text fg={infoColor()}>
              <b>+ New Session</b>
            </text>
          </box>

          <box flexDirection="column">
            <text fg={warningColor()}>
              <b>Pinned</b>
              <span style={{ fg: theme().text.muted }}>{` (${pinnedSessions().length})`}</span>
            </text>
            <Show
              when={pinnedSessions().length > 0}
              fallback={<text fg={faintColor()}>  None</text>}
            >
              <For each={pinnedSessions()}>
                {(session) => (
                  <SessionRow
                    session={session}
                    currentSessionID={props.currentSessionID}
                    pinned
                  />
                )}
              </For>
            </Show>
          </box>

          <box flexDirection="column">
            <text fg={infoColor()}>
              <b>Active</b>
              <span style={{ fg: theme().text.muted }}>{` (${activeSessions().length})`}</span>
            </text>
            <Show
              when={activeSessions().length > 0}
              fallback={<text fg={faintColor()}>  None</text>}
            >
              <For each={activeSessions()}>
                {(session) => (
                  <SessionRow
                    session={session}
                    currentSessionID={props.currentSessionID}
                  />
                )}
              </For>
            </Show>
          </box>

          <box flexDirection="column">
            <box
              flexDirection="row"
              gap={1}
              onMouseDown={() => {
                setArchivedOpen((open) => !open)
              }}
            >
              <text fg={theme().text.muted}>{archivedOpen() ? "▼" : "▶"}</text>
              <text fg={theme().text.muted}>
                <b>Archived</b>
                <span style={{ fg: faintColor() }}>{` ${archivedCountLabel()}`}</span>
              </text>
            </box>
            <Show when={archivedOpen()}>
              <Show
                when={visibleArchivedSessions().length > 0}
                fallback={<text fg={faintColor()}>  None</text>}
              >
                <For each={visibleArchivedSessions()}>
                  {(session) => (
                    <SessionRow
                      session={session}
                      currentSessionID={props.currentSessionID}
                      isArchived
                    />
                  )}
                </For>
                <Show when={recentArchivedSessions().length > ARCHIVED_LIMIT}>
                  <text fg={faintColor()}>  35+ — use /archived to search all</text>
                </Show>
              </Show>
            </Show>
          </box>

          <box flexDirection="column">
            <box
              flexDirection="row"
              gap={1}
              onMouseDown={() => {
                setExpiredOpen((open) => !open)
              }}
            >
              <text fg={faintColor()}>{expiredOpen() ? "▼" : "▶"}</text>
              <text fg={faintColor()}>
                <b>Expired</b>
                <span style={{ fg: faintColor() }}>{` ${expiredCountLabel()}`}</span>
              </text>
            </box>
            <Show when={expiredOpen()}>
              <Show
                when={visibleExpiredSessions().length > 0}
                fallback={<text fg={faintColor()}>  None</text>}
              >
                <For each={visibleExpiredSessions()}>
                  {(session) => (
                    <SessionRow
                      session={session}
                      currentSessionID={props.currentSessionID}
                      isArchived
                    />
                  )}
                </For>
                <Show when={expiredSessions().length > ARCHIVED_LIMIT}>
                  <text fg={faintColor()}>  35+ — use /archived to search all</text>
                </Show>
              </Show>
            </Show>
          </box>

          <text fg={faintColor()}>{"─".repeat(32)}</text>
        </box>
      )
    }

    const releaseSlot = context.ui.slot({
      prepend: "sidebar.content",
      render: ({ sessionID }) => <SessionsPanel currentSessionID={sessionID} />,
    })

    const unsubscribers = [
      context.data.on("session.created", scheduleRefresh),
      context.data.on("session.renamed", scheduleRefresh),
      context.data.on("session.archived", scheduleRefresh),
      context.data.on("session.unarchived", scheduleRefresh),
      context.data.on("session.deleted", scheduleRefresh),
      context.data.on("session.moved", scheduleRefresh),
      context.data.on("session.execution.started", (event) => {
        clearUnread(event.data.sessionID)
        clearFailed(event.data.sessionID)
        syncSpinnerTimer()
      }),
      context.data.on("session.execution.succeeded", (event) => {
        const rootID = context.data.session.root(event.data.sessionID)
        if (!isSessionRunning(rootID)) {
          markUnread(rootID)
        }
        syncSpinnerTimer()
      }),
      context.data.on("session.execution.failed", (event) => {
        const rootID = context.data.session.root(event.data.sessionID)
        if (rootID !== currentRootSessionID()) {
          markFailed(rootID)
        }
        syncSpinnerTimer()
      }),
      context.data.on("session.execution.interrupted", () => {
        syncSpinnerTimer()
      }),
    ]

    void refreshSessions()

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
          run: createNamedSession,
        },
        {
          id: "dotfiles.session.pin",
          title: "Pin or unpin current session",
          group: "Session",
          palette: true,
          slash: { name: "pin-session" },
          enabled: () => context.ui.router.current().type === "session",
          run: () => togglePin(),
        },
        {
          id: "dotfiles.session.archive",
          title: "Archive current session",
          group: "Session",
          palette: true,
          slash: { name: "archive", aliases: ["close"] },
          enabled: () => context.ui.router.current().type === "session",
          run: () => archiveSession(),
        },
        {
          id: "dotfiles.session.archived",
          title: "Browse archived sessions",
          group: "Session",
          palette: true,
          slash: { name: "archived" },
          run: openArchivedPicker,
        },
      ],
    }))

    let startup: ReturnType<typeof setTimeout> | undefined
    if (!opened && !process.argv.slice(2).some((arg) => sessionFlags.has(arg.split("=", 1)[0]))) {
      // Dispatch after setup so OpenCode's session commands are registered.
      startup = setTimeout(() => {
        if (opened || context.ui.router.current().type !== "home") return
        opened = true
        context.keymap.dispatch("session.list")
      }, 0)
    }

    return () => {
      disposed = true
      if (startup) clearTimeout(startup)
      if (refreshTimer) clearTimeout(refreshTimer)
      if (spinnerTimer) clearInterval(spinnerTimer)
      for (const stop of unsubscribers.reverse()) stop()
      releaseSlot()
    }
  },
})
