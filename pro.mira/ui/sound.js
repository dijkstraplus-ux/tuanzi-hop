// Every sound is made here, from oscillators: no audio files. Silent until the person turns sound on.
var Hop = globalThis.Hop || (globalThis.Hop = {})

Hop.sound = (() => {
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]
  const TUNE = [[0, 0], [4, 1], [7, 2], [12, 3], [9, 4.5], [7, 5], [4, 6], [2, 7], [0, 8]]
  let on = false
  let ctx = null
  let out = null
  let winding = null

  function ready() {
    if (!on) return false
    if (!ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) return false
      ctx = new Ctx()
      out = ctx.createGain()
      out.gain.value = 0.32
      out.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return true
  }

  function note({ type = 'sine', from, to = from, at = 0, long, loud, attack = 0.005 }) {
    const t = ctx.currentTime + at
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(from, t)
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + long)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(loud, t + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + long)
    osc.connect(gain).connect(out)
    osc.start(t)
    osc.stop(t + long + 0.02)
  }

  const pitch = step => 523.25 * 2 ** (step / 12)
  const bell = (step, at, loud = 0.3) => {
    note({ from: pitch(step), at, long: 0.5, loud })
    note({ from: pitch(step) * 2.01, at, long: 0.22, loud: loud * 0.3 })
  }

  function unwind() {
    if (!winding) return
    const { osc, gain } = winding
    winding = null
    const t = ctx.currentTime
    gain.gain.cancelScheduledValues(t)
    gain.gain.setTargetAtTime(0.0001, t, 0.015)
    osc.stop(t + 0.1)
  }

  return {
    get on() { return on },
    set(next) {
      on = !!next
      if (!on) {
        unwind()
        if (ctx) ctx.suspend().catch(() => {})
      }
    },
    hush() {
      unwind()
      if (ctx) ctx.suspend().catch(() => {})
    },
    wind(seconds) {
      if (!ready()) return
      unwind()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const t = ctx.currentTime
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(165, t)
      osc.frequency.exponentialRampToValueAtTime(495, t + seconds)
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.08)
      osc.connect(gain).connect(out)
      osc.start(t)
      winding = { osc, gain }
    },
    hop(power) {
      unwind()
      if (ready()) note({ from: 300, to: 520 + power * 320, long: 0.16, loud: 0.2 })
    },
    land(combo) {
      if (!ready()) return
      note({ from: 170, to: 82, long: 0.13, loud: 0.42 })
      if (combo) {
        bell(SCALE[Math.min(combo - 1, SCALE.length - 1)], 0, 0.26)
        bell(SCALE[Math.min(combo + 1, SCALE.length - 1)], 0.07, 0.2)
      }
    },
    fall() {
      unwind()
      if (!ready()) return
      note({ type: 'triangle', from: 440, to: 120, long: 0.3, loud: 0.18 })
      note({ from: 120, to: 55, at: 0.3, long: 0.22, loud: 0.5 })
    },
    treat() {
      if (ready()) [0, 4, 7, 12].forEach((s, i) => bell(s, i * 0.07, 0.2))
    },
    tune() {
      if (ready()) TUNE.forEach(([s, beat]) => bell(s, beat * 0.17, 0.2))
    },
  }
})()
