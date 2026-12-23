// The board everyone in this space shares. One key per person in the plugin's space storage, written only by those
// who chose to be on it, so two people finishing at once never overwrite each other.
var Hop = globalThis.Hop || (globalThis.Hop = {})

Hop.board = (() => {
  const PREFIX = 'best.'
  const AT_ONCE = 12
  const SHARED = { scope: 'space' }
  let me = null
  let rows = []

  const mine = () => PREFIX + me.id.replace(/[^\w.:-]/g, '_')

  return {
    get rows() { return rows },
    get id() { return me ? mine() : null },
    /** An onlooker cannot write to the space. (`me.canWrite` is about an open file, so it is always false here.) */
    get open() { return !!me && me.role !== 'viewer' },

    async start() {
      me = await space.me()
    },

    async read() {
      const keys = (await space.storage.keys(SHARED)).filter(k => k.startsWith(PREFIX))
      const found = []
      for (let i = 0; i < keys.length; i += AT_ONCE) {
        const some = keys.slice(i, i + AT_ONCE)
        const values = await Promise.all(some.map(k => space.storage.get(k, SHARED).catch(() => null)))
        values.forEach((v, j) => {
          if (v && Number.isFinite(v.best) && v.best > 0) found.push({ key: some[j], name: String(v.name || '?').slice(0, 60), best: Math.floor(v.best) })
        })
      }
      rows = found.sort((a, b) => b.best - a.best || a.name.localeCompare(b.name))
      return rows
    },

    write: best => space.storage.set(mine(), { name: me.name || '?', best }, SHARED),
    leave: () => space.storage.remove(mine(), SHARED),
  }
})()
