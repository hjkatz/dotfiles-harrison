import { Plugin } from "@opencode/plugin"
import { createHash } from "node:crypto"

const adjectives = [
  "amber", "bright", "calm", "clear", "cloudy", "cool", "crisp", "curious",
  "dappled", "distant", "dusky", "early", "faint", "gentle", "golden", "hidden",
  "icy", "kind", "lively", "lunar", "misty", "mossy", "nimble", "open",
  "pale", "quiet", "rapid", "rosy", "shady", "silver", "soft", "steady",
  "sunny", "swift", "tidal", "velvet", "warm", "wild", "windy", "wooded",
]

const nouns = [
  "aspen", "bay", "birch", "bluff", "brook", "cedar", "cinder", "clover",
  "comet", "cove", "creek", "dawn", "delta", "dune", "elm", "ember",
  "fern", "finch", "glade", "grove", "harbor", "heron", "islet", "juniper",
  "lake", "lark", "laurel", "maple", "meadow", "mesa", "oak", "orchard",
  "otter", "pine", "ridge", "river", "sparrow", "spruce", "willow", "wren",
]

function initialTitle(sessionID) {
  // Derive the name from the ID so the creation event and a concurrent title request agree.
  const hash = createHash("sha256").update(sessionID).digest()
  const adjective = adjectives[hash.readUInt16BE(0) % adjectives.length]
  const noun = nouns[hash.readUInt16BE(2) % nouns.length]
  return `${adjective}-${noun}`
}

export default Plugin.define({
  id: "dotfiles.session-preferences",
  async setup(context) {
    await context.session.hook("title", async (event) => {
      const session = await context.session.get({ sessionID: event.sessionID })
      const title = initialTitle(session.id)
      if (!session.parentID && (!session.title || session.title === title)) event.result ??= title
    })

    const shutdown = new AbortController()
    const options = { signal: shutdown.signal }
    const events = context.event.subscribe({ ...options, types: ["session.created"] })

    async function nameNewSessions() {
      for await (const { data } of events) {
        const { sessionID, title, parentID, location } = data
        if (title || parentID || location.directory !== context.location.directory) continue

        try {
          const session = await context.session.get({ sessionID }, options)
          if (!session.title) await context.session.update({ sessionID, title: initialTitle(sessionID) }, options)
        } catch {
          if (!shutdown.signal.aborted) console.warn(`Could not assign an initial title to session ${sessionID}`)
        }
      }
    }

    void nameNewSessions().catch(() => {
      if (!shutdown.signal.aborted) console.warn("Could not watch for new sessions to name")
    })
    return () => shutdown.abort()
  },
})
