import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const box = vm.createContext({ structuredClone, Math, Number })
vm.runInContext(fs.readFileSync(new URL('../pro.mira/ui/world.js', import.meta.url), 'utf8'), box)
const { World, pressFor, reachOf, FULL_PRESS, REST } = box.Hop

/** The same numbers in the same order every run. */
const dice = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const hop = (w, late = 0) => {
  const at = w.aim(pressFor(w.heading().far) + late)
  return w.land(at.x, at.z)
}

test('every next thing is in reach, clear of this one, wherever it slides', () => {
  for (let seed = 0; seed < 40; seed++) {
    const w = new World(dice(seed))
    for (let i = 0; i < 150; i++) {
      const { next, here } = w
      for (const side of next.move ? [-1, 1] : [0]) {
        const x = next.x + (next.move?.axis === 'x' ? side * next.move.span : 0)
        const z = next.z + (next.move?.axis === 'z' ? side * next.move.span : 0)
        assert.ok(pressFor(Math.hypot(x - w.x, z - w.z)) < FULL_PRESS)
        assert.ok(Math.max(Math.abs(x - here.x), Math.abs(z - here.z)) > here.half + next.half)
      }
      assert.equal(hop(w).how, 'landed')
    }
  }
})

test('dead centre pays 2, 4, 6 and on to 12; anywhere else pays 1 and ends the streak', () => {
  const w = new World(dice(1))
  assert.deepEqual(Array.from({ length: 8 }, () => hop(w).points), [2, 4, 6, 8, 10, 12, 12, 12])
  assert.equal(hop(w, 0.05).points, 1)
  assert.equal(w.combo, 0)
  assert.equal(w.score, 67)
})

test('too short stays put, too far misses', () => {
  const w = new World(dice(2))
  assert.equal(w.land(0.1, 0).how, 'stayed')
  assert.equal(w.score, 0)
  assert.equal(w.land(w.next.x + w.next.half + 1, w.next.z).how, 'missed')
  assert.ok(reachOf(99) === reachOf(FULL_PRESS))
})

test('a rest pays once, and only after long enough', () => {
  const w = new World(dice(3))
  w.here.kind = 'mug'
  assert.equal(w.rest(REST.mug.after - 0.1), 0)
  assert.equal(w.rest(REST.mug.after), REST.mug.points)
  assert.equal(w.rest(60), 0)
})

test('a run is taken up where it was; anything else is refused', () => {
  const w = new World(dice(4))
  for (let i = 0; i < 20; i++) hop(w)
  const saved = JSON.parse(JSON.stringify(w.save()))
  const again = new World(dice(5))
  assert.ok(again.load(saved))
  assert.equal(again.score, w.score)
  assert.equal(hop(again).how, 'landed')
  for (const junk of [null, {}, { v: 1 }, { ...saved, score: 'x' }, { ...saved, next: { kind: 'key' } }]) assert.equal(new World().load(junk), false)
})
