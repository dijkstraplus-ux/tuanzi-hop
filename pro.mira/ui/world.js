// The rules of Tuanzi Hop, with no drawing in them: how far a press carries, what counts as landing, what comes next.
// Ground coordinates are (x, z); on screen +x runs up and to the right, +z up and to the left. Every top is at y = 0.
var Hop = globalThis.Hop || (globalThis.Hop = {})

;(() => {
  const FULL_PRESS = 1.12 // seconds until a press stops growing
  const REACH = 3.35 // ground units one second of pressing carries
  const NUDGE = 0.18
  const HEIGHT = 0.62 // how high the things stand
  const PERFECT = 0.115
  const FOOT = 0.17 // how much of Tuanzi may hang over an edge before it tips
  const REST = { mug: { after: 1.6, points: 5 }, record: { after: 2.2, points: 10 } }
  const EVERYDAY = ['key', 'book', 'sticky', 'cookie', 'tape', 'eraser', 'parcel', 'key', 'book']
  const ROUND = new Set(['mug', 'cookie', 'tape'])

  const lerp = (a, b, t) => a + (b - a) * t
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

  /** How far a press of `seconds` jumps. */
  const reachOf = seconds => NUDGE + REACH * clamp(seconds, 0, FULL_PRESS)
  /** The press that jumps `distance`. */
  const pressFor = distance => clamp((distance - NUDGE) / REACH, 0, FULL_PRESS)

  /** Whether a point stands on a thing: 'on', 'edge' (it tips over) or 'off'. */
  function footing(thing, x, z) {
    const dx = Math.abs(x - thing.x)
    const dz = Math.abs(z - thing.z)
    const out = ROUND.has(thing.kind) ? Math.hypot(dx, dz) - thing.half : Math.max(dx, dz) - thing.half
    return out <= 0 ? 'on' : out <= FOOT ? 'edge' : 'off'
  }

  /** Where a sliding thing stands at `time`. */
  function slide(thing, time) {
    if (!thing.move) return
    const off = Math.sin(time * thing.move.speed + thing.move.phase) * thing.move.span
    thing.x = thing.move.x + (thing.move.axis === 'x' ? off : 0)
    thing.z = thing.move.z + (thing.move.axis === 'z' ? off : 0)
  }

  class World {
    constructor(random = Math.random) {
      this.random = random
      this.reset()
    }

    reset() {
      this.score = 0
      this.hops = 0
      this.combo = 0
      this.lastAxis = 'x'
      this.sameAxis = 1
      this.lastKind = ''
      this.count = 0
      this.here = { id: this.count++, kind: 'key', x: 0, z: 0, half: 0.6, tint: 0, rested: false }
      this.lastKind = 'key'
      this.passed = []
      this.next = this.place()
      this.x = 0
      this.z = 0
    }

    place() {
      const r = this.random
      const n = this.hops
      const hard = clamp(n / 60, 0, 1)
      if (this.sameAxis >= 3 || r() < 0.5) {
        this.lastAxis = this.lastAxis === 'x' ? 'z' : 'x'
        this.sameAxis = 1
      } else this.sameAxis += 1
      const axis = n === 0 ? 'x' : this.lastAxis
      const half = clamp(lerp(0.6, 0.37, Math.sqrt(hard)) + (r() - 0.5) * 0.12, 0.33, 0.64)
      const gap = lerp(0.42, lerp(0.85, 1.75, hard), n === 0 ? 0.4 : r())
      const span = n >= 15 && r() < lerp(0.12, 0.34, clamp((n - 15) / 40, 0, 1)) ? lerp(0.22, 0.42, r()) : 0
      const distance = Math.min(this.here.half + gap + span + half, REACH * FULL_PRESS - span - 0.35)
      let kind = this.lastKind
      const treat = r()
      if (n > 3 && treat < 0.075) kind = 'mug'
      else if (n > 6 && treat < 0.13) kind = 'record'
      if (kind === this.lastKind) do kind = EVERYDAY[Math.floor(r() * EVERYDAY.length)]; while (kind === this.lastKind)
      this.lastKind = kind
      const x = this.here.x + (axis === 'x' ? distance : 0)
      const z = this.here.z + (axis === 'z' ? distance : 0)
      return {
        id: this.count++, kind, x, z,
        half: kind === 'record' ? Math.max(half, 0.5) : kind === 'mug' ? Math.max(half, 0.42) : half,
        tint: Math.floor(r() * 5), rested: false,
        ...(span ? { move: { axis, x, z, span, speed: lerp(1.5, 2.5, r()), phase: r() * 6.28 } } : {}),
      }
    }

    /** The way Tuanzi faces: from where it stands towards the middle of the next thing. */
    heading() {
      const dx = this.next.x - this.x
      const dz = this.next.z - this.z
      const far = Math.hypot(dx, dz) || 1
      return { x: dx / far, z: dz / far, far }
    }

    /** Where a press of `seconds`, let go now, comes down. */
    aim(seconds) {
      const to = this.heading()
      const far = reachOf(seconds)
      return { x: this.x + to.x * far, z: this.z + to.z * far }
    }

    /** Come down at (x, z). Moves the world on when that is the next thing; says what happened. */
    land(x, z) {
      const on = footing(this.next, x, z)
      if (on === 'on') {
        const off = Math.hypot(x - this.next.x, z - this.next.z)
        const perfect = off <= PERFECT
        this.combo = perfect ? this.combo + 1 : 0
        const points = perfect ? Math.min(this.combo * 2, 12) : 1
        this.score += points
        this.hops += 1
        delete this.next.move
        this.passed.push(this.here)
        if (this.passed.length > 4) this.passed.shift()
        this.here = this.next
        this.x = perfect ? this.here.x : x
        this.z = perfect ? this.here.z : z
        this.next = this.place()
        return { how: 'landed', perfect, points, combo: this.combo }
      }
      const back = footing(this.here, x, z)
      if (back === 'on') {
        this.x = x
        this.z = z
        return { how: 'stayed' }
      }
      const edge = on === 'edge' ? this.next : back === 'edge' ? this.here : null
      return { how: 'missed', edge }
    }

    /** Points for having rested long enough on something nice, once each. */
    rest(seconds) {
      const treat = REST[this.here.kind]
      if (!treat || this.here.rested || seconds < treat.after) return 0
      this.here.rested = true
      this.score += treat.points
      return treat.points
    }

    save() {
      const { score, hops, combo, lastAxis, sameAxis, lastKind, count, here, next, x, z } = this
      return { v: 1, score, hops, combo, lastAxis, sameAxis, lastKind, count, here, next, x, z }
    }

    /** Take up a saved run; false when it is not one. */
    load(run) {
      const thing = t => t && typeof t.kind === 'string' && [t.x, t.z, t.half, t.tint].every(Number.isFinite)
      if (!run || run.v !== 1 || !thing(run.here) || !thing(run.next)) return false
      if (![run.score, run.hops, run.combo, run.sameAxis, run.count, run.x, run.z].every(Number.isFinite)) return false
      const { score, hops, combo, lastAxis, sameAxis, lastKind, count, here, next, x, z } = structuredClone(run)
      Object.assign(this, { score, hops, combo, lastAxis, sameAxis, lastKind, count, here, next, x, z, passed: [] })
      return true
    }
  }

  Object.assign(Hop, { World, slide, reachOf, pressFor, footing, lerp, clamp, HEIGHT, FULL_PRESS, REST, ROUND })
})()
