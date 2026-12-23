// Draws the game on one canvas. Flat cut-paper colours, isometric things, and Tuanzi as the flat blob it is.
var Hop = globalThis.Hop || (globalThis.Hop = {})

Hop.draw = (() => {
  const { HEIGHT, ROUND, lerp, clamp } = Hop
  const C = 0.866
  const S = 0.5
  const TAU = Math.PI * 2

  // Tuanzi's outline and eyes, in body widths from the middle of its base (traced from the tuanzi-pet cover).
  const BODY = [[0, -.733], [.056, -.791], [.121, -.821], [.197, -.844], [.268, -.832], [.331, -.8], [.384, -.752], [.424, -.694], [.456, -.631], [.481, -.567], [.493, -.5], [.5, -.434], [.501, -.368], [.497, -.302], [.483, -.239], [.456, -.179], [.419, -.126], [.373, -.082], [.319, -.049], [.263, -.025], [.206, -.012], [.151, -.003], [.099, .002], [.049, .002], [0, .001], [-.048, 0], [-.098, -.003], [-.149, -.009], [-.201, -.019], [-.257, -.033], [-.311, -.057], [-.362, -.09], [-.407, -.133], [-.446, -.183], [-.473, -.241], [-.489, -.304], [-.497, -.368], [-.5, -.434], [-.488, -.499], [-.472, -.563], [-.448, -.627], [-.411, -.683], [-.365, -.733], [-.303, -.762], [-.237, -.779], [-.171, -.781], [-.103, -.752], [-.045, -.706]]
  const EYES = [{ x: -.131, y: -.4, w: .118, h: .209 }, { x: .147, y: -.397, w: .128, h: .22 }]

  // Numbers cut from the same paper: strokes on a 10 x 14 grid, shared by the score and the points that pop up.
  const DIGITS = {
    0: 'M2.2 2.4L7.9 2L8.2 11.8L2 12Z', 1: 'M2.3 4.7L5.5 2.4L5.7 13.6', 2: 'M1 2.3L7.9 2L7.6 7L2.1 7.3L2.2 12L9.2 11.8',
    3: 'M1 2.2L7.9 2L7.8 11.9L.9 12.1M2.6 7L7.8 6.8', 4: 'M2.4 .6L2.1 8.4L9.5 8.1M7 3.8L7.2 13.6', 5: 'M9 2L2.3 2.3L2.2 7L7.8 6.7L7.9 11.8L1 12.1',
    6: 'M8.6 1.9L2.3 2.3L2 12L7.9 11.8L7.8 6.8L2.2 7', 7: 'M1 2.3L8 2L4.7 13.7', 8: 'M2.3 2.3L7.8 2L8 11.8L2 12ZM2.2 7L7.9 6.8',
    9: 'M1.4 12.1L7.9 11.8L7.8 2L2.2 2.3L2.3 7.2L7.8 6.9', '+': 'M5 3.9L5.1 11.1M1.4 7.6L8.7 7.4',
  }
  const paths = {}
  const digit = d => paths[d] || (paths[d] = new Path2D(DIGITS[d]))

  const LIGHT = ['#E3E1D8', '#D3DFD1', '#F1DCCB', '#D2DFE9', '#E1D8E8', '#F0E3BD']
  const DARK = ['#1D2030', '#18292A', '#30202C', '#15263B', '#29213D', '#30281C']
  const PAINT = {
    ink: '#3A4DB2', cream: '#F7F3E8', white: '#FFFFFF', coral: '#E9775C', mustard: '#EDB646', mint: '#8FC2A6',
    sky: '#8DB7DC', teal: '#4F9C99', wood: '#C99567', card: '#D3A877', coffee: '#7A4B32', cookie: '#DDAA6A', dark: '#2B2C3A',
  }
  const TINTS = [PAINT.coral, PAINT.teal, PAINT.mustard, PAINT.mint, PAINT.sky]

  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
  const cache = new Map()
  /** `a` with `t` of `b` in it, as a CSS colour. */
  function mix(a, b, t) {
    const key = a + b + Math.round(t * 100)
    let hit = cache.get(key)
    if (!hit) {
      const [p, q] = [rgb(a), rgb(b)]
      hit = '#' + p.map((v, i) => Math.round(lerp(v, q[i], Math.round(t * 100) / 100)).toString(16).padStart(2, '0')).join('')
      if (cache.size > 4000) cache.clear()
      cache.set(key, hit)
    }
    return hit
  }

  const outlines = new Map()
  /** A unit outline: a circle, or a square with corners rounded by `r`. Counter-clockwise in (x, z). */
  function outline(round, r) {
    const key = round ? 'o' : r
    let pts = outlines.get(key)
    if (pts) return pts
    pts = []
    if (round) for (let i = 0; i < 56; i++) pts.push([Math.cos(i / 56 * TAU), Math.sin(i / 56 * TAU)])
    else for (let q = 0; q < 4; q++) for (let i = 0; i <= 7; i++) {
      const a = (q + i / 7) * Math.PI / 2
      const sx = q === 0 || q === 3 ? 1 : -1
      const sz = q < 2 ? 1 : -1
      pts.push([sx * (1 - r) + Math.cos(a) * r, sz * (1 - r) + Math.sin(a) * r])
    }
    outlines.set(key, pts)
    return pts
  }

  function hull(points) {
    const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    const half = list => {
      const out = []
      for (const q of list) {
        while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop()
        out.push(q)
      }
      out.pop()
      return out
    }
    return half(p).concat(half(p.reverse()))
  }

  function trace(g, pts) {
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.closePath()
  }

  class Painter {
    constructor(canvas) {
      this.canvas = canvas
      this.g = canvas.getContext('2d')
      this.dark = false
      this.u = 80
    }

    size(width, height) {
      this.w = width
      this.h = height
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      this.canvas.width = Math.round(width * this.dpr)
      this.canvas.height = Math.round(height * this.dpr)
      this.u = clamp(Math.min(width / 5.4, height / 5.6), 40, 128)
    }

    /** The ground's colour at a scene, which may lie between two. */
    ground(scene) {
      const list = this.dark ? DARK : LIGHT
      const i = Math.floor(scene)
      return mix(list[i % list.length], list[(i + 1) % list.length], scene - i)
    }

    at(x, y, z) {
      const { u } = this
      return [this.ox + (x - z) * C * u, this.oy - (x + z) * S * u - y * u]
    }

    /** Things are a little dimmer in the dark; the blue ones more, or Tuanzi would not stand out on them. */
    tone(hex) { return this.dark ? mix(hex, '#1A1D30', hex === PAINT.sky ? 0.44 : 0.14) : hex }

    /** An upright solid: its outline scaled by `top` above and `foot` below, between two heights. */
    solid(t, pts, top, foot, y0, y1, color, bare) {
      const { g } = this
      const n = pts.length
      const base = this.tone(color)
      const lit = mix(base, '#FFFFFF', this.dark ? 0.05 : 0.14)
      const left = mix(base, '#3B3566', 0.13)
      const right = mix(base, '#2C2A5C', 0.32)
      const up = pts.map(([x, z]) => this.at(t.x + x * top, y1, t.z + z * top))
      const low = pts.map(([x, z]) => this.at(t.x + x * foot, y0, t.z + z * foot))
      // The sides that face us, in order from the left; each is painted through to the end so no seam shows between two.
      const seen = []
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        const nx = pts[j][1] - pts[i][1]
        const nz = pts[i][0] - pts[j][0]
        if (nx + nz < -1e-6) seen.push({ i, j, turn: clamp(Math.atan2(-nz, -nx) / (Math.PI / 2), 0, 1) })
      }
      const first = seen.findIndex((s, k) => seen[(k + seen.length - 1) % seen.length].j !== s.i)
      const run = seen.slice(first).concat(seen.slice(0, first))
      let last = -1
      run.forEach((s, k) => {
        const step = Math.round(s.turn * 40) / 40
        if (step === last) return
        last = step
        g.beginPath()
        g.moveTo(...up[s.i])
        for (let m = k; m < run.length; m++) g.lineTo(...up[run[m].j])
        for (let m = run.length - 1; m >= k; m--) g.lineTo(...low[run[m].j])
        g.lineTo(...low[s.i])
        g.closePath()
        g.fillStyle = mix(left, right, step)
        g.fill()
      })
      if (bare) return
      trace(g, up)
      g.fillStyle = lit
      g.fill()
    }

    /** Draw on the flat top of something: x runs along +x, y down along -z, in ground units. */
    flat(t, y, paint) {
      const { g, dpr, u } = this
      const [X, Y] = this.at(t.x, y, t.z)
      g.save()
      g.setTransform(dpr * C * u, -dpr * S * u, dpr * C * u, dpr * S * u, X * dpr, Y * dpr)
      paint(g)
      g.restore()
    }

    shade(t, lift) {
      const { g } = this
      const pts = outline(ROUND.has(t.kind), 0.2)
      const spread = t.kind === 'key' ? 1.14 : 1
      const far = HEIGHT * 0.95
      const foot = pts.map(([x, z]) => this.at(t.x + x * t.half * spread, -HEIGHT, t.z + z * t.half * spread))
      const cast = pts.map(([x, z]) => this.at(t.x + x * t.half + far * 0.62, -HEIGHT, t.z + z * t.half - far * 0.36))
      trace(g, hull(foot.concat(cast)))
      g.globalAlpha = 1 - lift
      g.fillStyle = this.shadow
      g.fill()
      g.globalAlpha = 1
    }

    thing(t, now) {
      const { g } = this
      const k = t.k ?? 1
      const drop = t.drop ?? 0
      const y = v => -HEIGHT + (v + HEIGHT) * k + drop
      const r = t.half
      const tint = TINTS[t.tint % TINTS.length]
      const ink = c => this.tone(c)
      g.globalAlpha = t.alpha ?? 1
      if (t.kind === 'key') {
        const cap = t.tint === 1 ? PAINT.teal : t.tint === 0 ? PAINT.coral : PAINT.cream
        const word = ['esc', '↵', '⌘', 'tab', '?'][t.tint % 5]
        this.solid(t, outline(false, 0.24), r, r * 1.14, y(-HEIGHT), y(0), cap)
        this.flat(t, y(0), c => {
          c.fillStyle = mix(ink(cap), '#FFFFFF', this.dark ? 0.12 : 0.32)
          c.beginPath()
          c.roundRect(-r * 0.84, -r * 0.84, r * 1.68, r * 1.68, r * 0.24)
          c.fill()
          c.fillStyle = cap === PAINT.cream ? ink('#4A4C63') : '#FFFFFF'
          c.scale(r / 100, r / 100)
          c.font = `700 ${word.length > 1 ? 46 : 62}px ui-rounded, -apple-system, "Segoe UI", sans-serif`
          c.textBaseline = 'alphabetic'
          c.fillText(word, -66, -24)
        })
      } else if (t.kind === 'book') {
        const other = TINTS[(t.tint + 2) % TINTS.length]
        const sq = outline(false, 0.07)
        const one = (a, b, cover, s) => {
          const lid = 0.055
          this.solid(t, sq, r * s, r * s, y(a), y(a + lid), cover)
          this.solid(t, sq, r * s * 0.93, r * s * 0.93, y(a + lid), y(b - lid), PAINT.cream)
          this.solid(t, sq, r * s, r * s, y(b - lid), y(b), cover)
        }
        one(-HEIGHT, -0.3, other, 1.02)
        one(-0.3, 0, tint, 1)
        this.flat(t, y(0), c => {
          c.fillStyle = 'rgba(255,255,255,.82)'
          c.fillRect(-r * 0.62, -r * 0.62, r * 0.86, r * 0.2)
          c.fillRect(-r * 0.62, -r * 0.3, r * 0.5, r * 0.1)
          c.fillStyle = 'rgba(30,28,70,.16)'
          c.fillRect(-r * 0.93, -r, r * 0.1, r * 2)
        })
      } else if (t.kind === 'sticky') {
        const paper = t.tint % 2 ? '#F6D667' : '#F2B8B0'
        const sq = outline(false, 0.03)
        this.solid(t, sq, r, r, y(-HEIGHT), y(0), paper)
        g.strokeStyle = 'rgba(70,50,60,.13)'
        g.lineWidth = Math.max(1, this.u * 0.011)
        for (let v = -HEIGHT + 0.12; v < -0.05; v += 0.12) {
          g.beginPath()
          g.moveTo(...this.at(t.x - r, y(v), t.z + r))
          g.lineTo(...this.at(t.x - r, y(v), t.z - r))
          g.lineTo(...this.at(t.x + r, y(v), t.z - r))
          g.stroke()
        }
        this.flat(t, y(0), c => {
          c.strokeStyle = 'rgba(52,54,98,.72)'
          c.lineWidth = r * 0.075
          c.lineCap = 'round'
          c.lineJoin = 'round'
          for (const [row, len] of [[-0.42, 0.66], [0, 0.5], [0.42, 0.72]]) {
            c.beginPath()
            c.moveTo(-r * 0.64, r * row)
            c.lineTo(-r * 0.55, r * (row + 0.1))
            c.lineTo(-r * 0.38, r * (row - 0.14))
            c.moveTo(-r * 0.14, r * row)
            c.bezierCurveTo(r * 0.05, r * (row - 0.08), r * 0.2, r * (row + 0.08), r * len, r * row)
            c.stroke()
          }
        })
      } else if (t.kind === 'cookie') {
        const o = outline(true)
        const each = HEIGHT / 3
        for (let i = 0; i < 3; i++) {
          const a = -HEIGHT + each * i
          const wide = r * (i === 1 ? 0.95 : 1)
          this.solid(t, o, wide * 0.97, wide * 0.93, y(a), y(a + each * 0.3), PAINT.cookie)
          this.solid(t, o, wide, wide * 0.98, y(a + each * 0.3), y(a + each), PAINT.cookie)
        }
        this.flat(t, y(0), c => {
          for (const [a, d, s] of [[0.4, 0.68, 0.1], [1.5, 0.4, 0.12], [2.5, 0.72, 0.09], [3.5, 0.5, 0.11], [4.4, 0.74, 0.1], [5.5, 0.62, 0.12], [0, 0.12, 0.09]]) {
            c.fillStyle = ink('#6B4029')
            c.beginPath()
            c.arc(Math.cos(a) * d * r, Math.sin(a) * d * r, s * r, 0, TAU)
            c.fill()
          }
        })
      } else if (t.kind === 'tape') {
        const o = outline(true)
        this.solid(t, o, r, r, y(-HEIGHT), y(0), tint)
        this.flat(t, y(0), c => {
          const ring = (d, color) => { c.fillStyle = color; c.beginPath(); c.arc(0, 0, r * d, 0, TAU); c.fill() }
          c.strokeStyle = 'rgba(30,28,70,.1)'
          c.lineWidth = r * 0.02
          for (const d of [0.9, 0.8, 0.7]) { c.beginPath(); c.arc(0, 0, r * d, 0, TAU); c.stroke() }
          ring(0.6, ink(PAINT.cream))
          ring(0.5, mix(ink(PAINT.card), '#2C2A5C', 0.5))
        })
      } else if (t.kind === 'eraser') {
        const sq = outline(false, 0.16)
        this.solid(t, sq, r, r, y(-HEIGHT), y(-0.5), tint)
        this.solid(t, sq, r, r, y(-0.5), y(-0.38), PAINT.white)
        this.solid(t, sq, r, r, y(-0.38), y(-0.2), tint)
        this.solid(t, sq, r * 0.95, r * 0.95, y(-0.2), y(0), PAINT.white)
        this.flat(t, y(0), c => {
          c.fillStyle = 'rgba(60,62,110,.13)'
          for (const [x, z, w] of [[0.2, 0.5, 0.42], [0.34, 0.34, 0.26], [-0.5, -0.56, 0.3]]) {
            c.beginPath()
            c.roundRect(r * x, r * z, r * w, r * 0.07, r * 0.035)
            c.fill()
          }
        })
      } else if (t.kind === 'parcel') {
        const sq = outline(false, 0.03)
        this.solid(t, sq, r, r, y(-HEIGHT), y(0), PAINT.card)
        const band = r * 0.17
        g.fillStyle = mix(ink('#F1DFC0'), '#3B3566', 0.13)
        trace(g, [[-band, 0], [band, 0], [band, -0.2], [-band, -0.2]].map(([z, v]) => this.at(t.x - r, y(v), t.z + z)))
        g.fill()
        this.flat(t, y(0), c => {
          c.fillStyle = ink('#F1DFC0')
          c.fillRect(-r, -band, r * 2, band * 2)
          c.fillStyle = ink(PAINT.white)
          c.fillRect(r * 0.12, r * 0.34, r * 0.66, r * 0.46)
          c.fillStyle = ink('#4A4C63')
          for (let i = 0; i < 7; i++) c.fillRect(r * (0.2 + i * 0.074), r * 0.44, r * (i % 3 ? 0.026 : 0.045), r * 0.26)
        })
      } else if (t.kind === 'mug') {
        const o = outline(true)
        const cup = t.tint % 2 ? PAINT.white : PAINT.sky
        // The handle, behind the cup on its right.
        const [hx, hy] = this.at(t.x + r * 0.74, y(-HEIGHT * 0.5), t.z - r * 0.74)
        g.strokeStyle = mix(ink(cup), '#2C2A5C', 0.26)
        g.lineWidth = this.u * 0.105
        g.beginPath()
        g.ellipse(hx + this.u * 0.02, hy, this.u * 0.17, this.u * 0.19 * k, 0, 0, TAU)
        g.stroke()
        this.solid(t, o, r, r * 0.92, y(-HEIGHT), y(0), cup)
        this.flat(t, y(0), c => {
          c.fillStyle = mix(ink(PAINT.coffee), '#1A1022', 0.3)
          c.beginPath(); c.arc(0, 0, r * 0.88, 0, TAU); c.fill()
          c.fillStyle = ink(PAINT.coffee)
          c.beginPath(); c.arc(-r * 0.03, r * 0.03, r * 0.82, 0, TAU); c.fill()
          c.fillStyle = ink('#EBD3B4')
          c.save()
          c.rotate(Math.PI * 0.25)
          c.beginPath()
          c.moveTo(0, r * 0.5)
          c.bezierCurveTo(-r * 0.75, 0, -r * 0.42, -r * 0.6, 0, -r * 0.22)
          c.bezierCurveTo(r * 0.42, -r * 0.6, r * 0.75, 0, 0, r * 0.5)
          c.fill()
          c.restore()
        })
      } else if (t.kind === 'record') {
        const sq = outline(false, 0.1)
        this.solid(t, sq, r, r, y(-HEIGHT), y(-0.08), PAINT.wood)
        this.solid(t, sq, r, r, y(-0.08), y(0), PAINT.cream)
        this.flat(t, y(0), c => {
          c.fillStyle = ink(PAINT.dark)
          c.beginPath(); c.arc(0, 0, r * 0.84, 0, TAU); c.fill()
          c.strokeStyle = 'rgba(255,255,255,.13)'
          c.lineWidth = r * 0.018
          for (const d of [0.74, 0.64, 0.54, 0.44]) { c.beginPath(); c.arc(0, 0, r * d, 0, TAU); c.stroke() }
          c.rotate(t.spin ?? 0)
          c.fillStyle = 'rgba(255,255,255,.1)'
          for (const a of [0, Math.PI]) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r * 0.82, a, a + 0.42); c.fill() }
          c.fillStyle = PAINT.coral
          c.beginPath(); c.arc(0, 0, r * 0.32, 0, TAU); c.fill()
          c.fillStyle = PAINT.cream
          c.fillRect(-r * 0.2, -r * 0.045, r * 0.4, r * 0.09)
        })
      }
      g.globalAlpha = 1
    }

    hero(h) {
      const { g, u } = this
      const w = 0.72 * u
      const [X, Y] = this.at(h.x, h.y, h.z)
      const wide = 1 + h.squash * 0.34 - h.stretch * 0.12
      const tall = 1 - h.squash * 0.46 + h.stretch * 0.16
      g.save()
      g.translate(X, Y + w * 0.13)
      if (h.spin || h.tilt) {
        const mid = -w * 0.42 * tall
        g.translate(0, mid)
        g.rotate(h.spin + h.tilt)
        g.translate(0, -mid)
      }
      g.scale(w * wide, w * tall)
      g.beginPath()
      const n = BODY.length
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      g.moveTo(...mid(BODY[n - 1], BODY[0]))
      for (let i = 0; i < n; i++) g.quadraticCurveTo(...BODY[i], ...mid(BODY[i], BODY[(i + 1) % n]))
      g.closePath()
      g.fillStyle = this.dark ? '#7488F2' : '#394DB2'
      g.fill()
      const lx = h.look * 0.052
      const ly = h.lookUp * -0.03
      g.fillStyle = g.strokeStyle = '#FFFFFF'
      g.lineCap = 'round'
      g.lineJoin = 'round'
      EYES.forEach((e, i) => {
        const x = e.x + lx
        const y = e.y + ly
        g.beginPath()
        if (h.mood === 'glad') {
          g.lineWidth = 0.05
          g.moveTo(x - 0.075, y + 0.035)
          g.quadraticCurveTo(x, y - 0.115, x + 0.075, y + 0.035)
          g.stroke()
        } else if (h.mood === 'flat') {
          g.lineWidth = 0.045
          const d = i ? 1 : -1
          g.moveTo(x - 0.08, y - 0.03 * d)
          g.lineTo(x + 0.08, y + 0.03 * d)
          g.stroke()
        } else if (h.mood === 'asleep') {
          g.lineWidth = 0.042
          g.moveTo(x - 0.07, y)
          g.quadraticCurveTo(x, y + 0.055, x + 0.07, y)
          g.stroke()
        } else {
          const open = h.mood === 'wide' ? 1.12 : lerp(1, 0.1, h.blink) * (1 - h.squash * 0.35)
          g.ellipse(x, y, e.w / 2, e.h / 2 * open, 0, 0, TAU)
          g.fill()
        }
      })
      g.restore()
    }

    number(text, x, y, height, color, alpha) {
      const { g } = this
      const s = height / 14
      const step = 10.6 * s
      g.save()
      g.globalAlpha = alpha
      g.strokeStyle = color
      g.lineWidth = 3.3
      g.lineCap = 'butt'
      g.lineJoin = 'miter'
      g.translate(x - text.length * step / 2, y - height)
      for (const d of text) {
        g.save()
        g.scale(s, s)
        g.stroke(digit(d))
        g.restore()
        g.translate(step, 0)
      }
      g.restore()
    }

    frame(view) {
      const { g, dpr, w, h, u } = this
      const { world, hero, camera, now, effects } = view
      const ground = this.ground(view.scene)
      this.shadow = mix(ground, this.dark ? '#05060F' : '#3A3A78', this.dark ? 0.38 : 0.13)
      this.ox = w / 2 - (camera.x - camera.z) * C * u
      this.oy = h * view.level + (camera.x + camera.z) * S * u
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.fillStyle = ground
      g.fillRect(0, 0, w, h)

      const things = [...world.passed, world.here, world.next]
      for (const t of things) this.shade(t, clamp((t.drop ?? 0) / 1.2, 0, 1) || 1 - (t.alpha ?? 1))

      // Tuanzi's own shadow, on whatever is under it.
      const under = [world.next, world.here].find(t => Hop.footing(t, hero.x, hero.z) === 'on')
      const floor = hero.y < -0.02 && !hero.down ? hero.y : under && !hero.down ? 0 : -HEIGHT
      const spot = () => {
        if (hero.y < -0.02 && !hero.down) return
        const high = clamp((hero.y - floor) / 2, 0, 1)
        this.flat({ x: hero.x + 0.06, z: hero.z - 0.06 }, floor, c => {
          c.fillStyle = `rgba(24,22,64,${lerp(this.dark ? 0.34 : 0.2, 0.05, high)})`
          c.beginPath()
          c.arc(0, 0, lerp(0.24, 0.16, high) * (1 + hero.squash * 0.35), 0, TAU)
          c.fill()
        })
      }

      const order = things.slice().sort((a, b) => b.x + b.z - a.x - a.z)
      const depth = hero.x + hero.z
      let drawn = !hero.down
      for (const t of order) {
        if (!drawn && t.x + t.z < depth) {
          spot()
          this.hero(hero)
          drawn = true
        }
        this.thing(t, now)
      }
      if (!hero.down) spot()
      for (const e of effects) if (e.kind === 'ring') {
        const p = clamp((now - e.at) / e.long, 0, 1)
        if (p > 0 && p < 1) this.flat(e, 0.004, c => {
          c.strokeStyle = e.color
          c.globalAlpha = (1 - p) * 0.9
          c.lineWidth = lerp(0.085, 0.012, p)
          c.beginPath()
          c.arc(0, 0, lerp(0.2, e.size, 1 - (1 - p) ** 3), 0, TAU)
          c.stroke()
        })
      }
      if (!drawn || !hero.down) {
        if (hero.down) spot()
        this.hero(hero)
      }
      for (const e of effects) this.effect(e, now)
    }

    effect(e, now) {
      const { g, u } = this
      const p = (now - e.at) / e.long
      if (p <= 0 || p >= 1 || e.kind === 'ring') return
      if (e.kind === 'dot') {
        const q = e.inward ? 1 - p : 1 - (1 - p) ** 2
        const [X, Y] = this.at(e.x + e.dx * q, e.y + e.dy * q - (e.inward ? 0 : e.fall * p * p), e.z + e.dz * q)
        g.globalAlpha = e.inward ? Math.sin(p * Math.PI) : 1 - p * p
        g.fillStyle = e.color
        g.beginPath()
        g.arc(X, Y, u * e.size * (e.inward ? 1 : 1 - p * 0.6), 0, TAU)
        g.fill()
      } else if (e.kind === 'points') {
        const [X, Y] = this.at(e.x, e.y, e.z)
        const rise = 1 - (1 - p) ** 3
        const pop = p < 0.16 ? lerp(0.5, 1.12, p / 0.16) : p < 0.28 ? lerp(1.12, 1, (p - 0.16) / 0.12) : 1
        this.number(e.text, X, Y - u * (0.1 + rise * 0.5), u * e.size * pop, e.color, p > 0.7 ? (1 - p) / 0.3 : 1)
      } else if (e.kind === 'steam') {
        const [X, Y] = this.at(e.x, e.y + p * 0.75, e.z)
        g.globalAlpha = Math.sin(p * Math.PI) * 0.75
        g.strokeStyle = this.dark ? '#D9DDF5' : '#FFFFFF'
        g.lineWidth = u * 0.05
        g.lineCap = 'round'
        g.beginPath()
        g.moveTo(X, Y)
        g.bezierCurveTo(X + u * 0.09, Y - u * 0.08, X - u * 0.09, Y - u * 0.16, X, Y - u * 0.25)
        g.stroke()
      } else if (e.kind === 'note') {
        const [X, Y] = this.at(e.x, e.y + p * 0.95, e.z)
        const sway = Math.sin(p * 7 + e.turn) * u * 0.1
        g.globalAlpha = p > 0.6 ? (1 - p) / 0.4 : 1
        g.fillStyle = g.strokeStyle = e.color
        g.lineWidth = u * 0.032
        g.beginPath()
        g.ellipse(X + sway, Y, u * 0.065, u * 0.048, -0.4, 0, TAU)
        g.fill()
        g.beginPath()
        g.moveTo(X + sway + u * 0.054, Y - u * 0.01)
        g.lineTo(X + sway + u * 0.054, Y - u * 0.24)
        g.quadraticCurveTo(X + sway + u * 0.07, Y - u * 0.17, X + sway + u * 0.15, Y - u * 0.14)
        g.stroke()
      }
      g.globalAlpha = 1
    }
  }

  return { Painter, DIGITS, PAINT, mix }
})()
