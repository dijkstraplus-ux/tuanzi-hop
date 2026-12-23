;(() => {
  const { World, slide, reachOf, FULL_PRESS, HEIGHT, REST, lerp, clamp, words, sound, board } = Hop
  const { Painter, DIGITS, PAINT, mix } = Hop.draw
  const $ = id => document.getElementById(id)
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const SCENE_HOPS = 12
  const SLEEP_AFTER = 40

  const world = new World()
  const painter = new Painter($('stage'))
  const kept = { best: 0, games: 0, sound: false, joined: false, lang: '' }
  const hero = { x: 0, y: 0, z: 0, squash: 0, stretch: 0, spin: 0, tilt: 0, mood: '', look: 1, lookUp: 1, blink: 0, down: false }
  const camera = { x: 0, z: 0 }
  let effects = []
  let state = 'ready' // ready, winding, flying, falling, over
  let now = 0
  let scene = 0
  let level = 0.56
  let pressedAt = 0
  let early = false // pressed while still in the air: the next press starts on landing
  let nextDot = 0
  let landedAt = -9
  let landedHard = 0
  let gladUntil = 0
  let actedAt = 0
  let blinkAt = 2
  let flight = null
  let fall = null
  let musicUntil = 0
  let record = false
  let shown = true
  let frame = 0
  let nap = 0
  let before = 0
  let overAt = 0
  let ready = false

  /** Where the camera rests: between Tuanzi's thing and the next one, or wherever it fell. */
  const middle = () => {
    const to = fall ? fall.end : world.next.move || world.next
    return { x: lerp(world.here.x, to.x, 0.5), z: lerp(world.here.z, to.z, 0.5) }
  }
  const asleep = () => state === 'ready' && now - actedAt > SLEEP_AFTER
  const resting = () => state === 'ready' && !!REST[world.here.kind] && !world.here.rested

  // ---- the loop: runs only while something moves ----

  function busy() {
    if (state !== 'ready' && state !== 'over') return true
    if (effects.length || now - landedAt < 1.3 || now < musicUntil || now < gladUntil) return true
    const to = middle()
    if (Math.hypot(to.x - camera.x, to.z - camera.z) > 0.004 || Math.abs(level - wantLevel()) > 0.002) return true
    if (scene !== Math.floor(world.hops / SCENE_HOPS)) return true
    if (state === 'over' || asleep()) return false
    return !!world.next.move || resting() || now >= blinkAt
  }

  function wake() {
    clearTimeout(nap)
    if (frame || !shown || !ready) return
    before = performance.now()
    frame = requestAnimationFrame(tick)
  }

  function tick(t) {
    frame = 0
    const dt = clamp((t - before) / 1000, 0, 0.1)
    before = t
    now += dt
    step(dt)
    paint()
    if (busy()) frame = requestAnimationFrame(tick)
    else if (shown && state === 'ready' && !asleep()) {
      // Nothing moves until the next blink, or until it falls asleep.
      const wait = Math.max(0.05, Math.min(blinkAt, actedAt + SLEEP_AFTER + 0.05) - now)
      nap = setTimeout(() => {
        now += wait
        wake()
      }, wait * 1000)
    }
  }

  const wantLevel = () => ($('panel').hidden ? (painter.h < 470 ? 0.5 : 0.56) : painter.h < 560 ? 0.3 : 0.36)

  function step(dt) {
    const ease = rate => 1 - Math.exp(-dt * rate)
    const to = middle()
    camera.x += (to.x - camera.x) * ease(5)
    camera.z += (to.z - camera.z) * ease(5)
    level += (wantLevel() - level) * ease(7)
    const target = Math.floor(world.hops / SCENE_HOPS)
    scene = scene < target ? Math.min(target, scene + dt / 1.8) : target

    // Things: the next one drops in, the ones left behind fade, the one just landed on gives a little.
    const next = world.next
    if (!asleep()) slide(next, now)
    const age = next.born === undefined ? 9 : now - next.born
    next.alpha = clamp(age / 0.16, 0, 1)
    next.drop = calm.matches || age > 0.62 ? 0 : age < 0.3 ? 1.1 * (1 - (age / 0.3) ** 2) : 0.09 * Math.sin((age - 0.3) / 0.32 * Math.PI)
    world.passed.forEach((p, i) => {
      if (i < world.passed.length - 2) p.alpha = Math.max(0, (p.alpha ?? 1) - dt * 3)
      p.k = 1
    })
    const since = now - landedAt
    const dip = since < 1.2 ? Math.exp(-since * 6.5) * Math.cos(since * 19) * landedHard : 0
    world.here.k = 1 - dip * 0.2

    hero.squash = Math.max(0, dip * 0.6)
    hero.stretch = Math.max(0, -dip * 0.6)
    hero.spin = hero.tilt = 0
    hero.y = 0
    const facing = world.next.x - world.here.x > world.next.z - world.here.z ? 1 : -1
    hero.look += (facing - hero.look) * ease(12)
    hero.lookUp += (1 - hero.lookUp) * ease(12)
    if (now >= blinkAt + 0.16) blinkAt = now + 2 + Math.random() * 3.5
    hero.blink = now >= blinkAt ? Math.sin((now - blinkAt) / 0.16 * Math.PI) : 0
    hero.mood = now < gladUntil ? 'glad' : asleep() ? 'asleep' : ''

    if (state === 'winding') wind()
    else if (state === 'flying') fly()
    else if (state === 'falling' || state === 'over') drop()
    else if (resting()) rest()
    if (world.here.kind === 'record' && (resting() || now < musicUntil)) world.here.spin = (world.here.spin || 0) - dt * 3.4
    if (state !== 'flying' && !hero.down) {
      hero.x = world.x
      hero.z = world.z
      hero.y = -HEIGHT * (1 - world.here.k)
    }
    effects = effects.filter(e => now < e.at + e.long)
  }

  const inkColor = () => (painter.dark ? '#E8EAFB' : PAINT.ink)

  function wind() {
    const power = clamp((performance.now() - pressedAt) / 1000 / FULL_PRESS, 0, 1)
    const eased = 1 - (1 - power) ** 1.7
    world.here.k = 1 - eased * 0.3
    hero.squash = eased * 0.9
    hero.mood = ''
    if (!calm.matches && power < 1 && now >= nextDot) {
      nextDot = now + 0.045
      const a = Math.random() * Math.PI * 2
      const d = 0.5 + Math.random() * 0.45
      effects.push({ kind: 'dot', inward: true, at: now, long: 0.38, x: world.x, y: 0.05, z: world.z, dx: Math.cos(a) * d, dy: 0.15 + Math.random() * 0.7, dz: Math.sin(a) * d, size: 0.03 + Math.random() * 0.025, color: inkColor() })
    }
  }

  /** `at` is when the hand moved, by the event's own clock: a slow frame must not lengthen a press. */
  function press(at = performance.now()) {
    actedAt = now
    if (!ready) return
    if (state === 'over') {
      if (now - overAt > 0.35) restart()
      return
    }
    early = state === 'flying'
    if (state !== 'ready') return
    if (!$('panel').hidden) return closePanel()
    state = 'winding'
    pressedAt = at
    nextDot = now
    $('title').classList.add('gone')
    $('intro').classList.add('gone')
    sound.wind(FULL_PRESS)
    wake()
  }

  function release(at = performance.now()) {
    early = false
    if (state !== 'winding') return
    const seconds = Math.max(0, at - pressedAt) / 1000
    const to = world.aim(seconds)
    const far = reachOf(seconds)
    state = 'flying'
    flight = { from: { x: world.x, z: world.z }, to, at: now, long: 0.34 + far * 0.06, high: 0.62 + far * 0.24, turn: to.x - world.x > to.z - world.z ? 1 : -1 }
    world.here.k = 1
    landedHard = -0.7
    landedAt = now
    sound.hop(clamp(seconds / FULL_PRESS, 0, 1))
    wake()
  }

  function cancel() {
    early = false
    if (state !== 'winding') return
    state = 'ready'
    landedAt = now
    landedHard = 0.4
    sound.hush()
    wake()
  }

  function fly() {
    const p = clamp((now - flight.at) / flight.long, 0, 1)
    hero.x = lerp(flight.from.x, flight.to.x, p)
    hero.z = lerp(flight.from.z, flight.to.z, p)
    hero.y = 4 * flight.high * p * (1 - p)
    hero.squash = 0
    hero.stretch = Math.max(0, 1 - p * 5) * 0.9 + Math.max(0, p * 6 - 5) * 0.5
    hero.mood = 'wide'
    if (!calm.matches) {
      const q = clamp((p - 0.08) / 0.8, 0, 1)
      hero.spin = flight.turn * Math.PI * 2 * (q * q * (3 - 2 * q))
    }
    if (p === 1) touchDown()
  }

  function touchDown() {
    const { x, z } = flight.to
    flight = null
    actedAt = now
    const came = world.land(x, z)
    if (came.how === 'missed') {
      state = 'falling'
      hero.down = true
      let end = { x, z }
      if (came.edge) {
        // Tipped over an edge: slide off the side it hung over.
        const t = came.edge
        const dx = x - t.x
        const dz = z - t.z
        const clear = t.half + 0.34
        end = Math.abs(dx) > Math.abs(dz) ? { x: t.x + Math.sign(dx) * clear, z } : { x, z: t.z + Math.sign(dz) * clear }
      }
      // Behind the thing it flew over, it would lie out of sight: let it roll on until it shows.
      for (const t of [world.next, world.here]) {
        const dx = end.x - t.x
        const dz = end.z - t.z
        if (dx + dz > 0 && Math.max(Math.abs(dx), Math.abs(dz)) < t.half + 0.8) {
          if (dx > dz) end.x = t.x + t.half + 0.8
          else end.z = t.z + t.half + 0.8
          break
        }
      }
      fall = { at: now, from: { x, z }, end, tip: came.edge ? 0.16 : 0, long: came.edge ? 0.42 : 0.2, turn: end.x - x > end.z - z ? 1 : -1, hit: false }
      sound.fall()
      return
    }
    state = 'ready'
    landedAt = now
    landedHard = 1
    hero.y = 0
    if (early) press()
    if (came.how === 'stayed') return sound.land(0)
    world.next.born = now + 0.06
    world.next.alpha = 0
    sound.land(came.combo)
    drawScore()
    const color = came.perfect ? (painter.dark ? '#F6C964' : '#D9603F') : inkColor()
    effects.push({ kind: 'points', at: now, long: 0.95, x: world.x, y: 0.72, z: world.z, text: '+' + came.points, size: came.perfect ? 0.36 : 0.27, color })
    if (came.perfect) {
      gladUntil = now + 0.7
      for (let i = 0; i < Math.min(came.combo, 3); i++) effects.push({ kind: 'ring', at: now + i * 0.1, long: 0.6, x: world.x, y: 0, z: world.z, size: world.here.half * 1.5 + i * 0.16, color: painter.dark ? '#F6C964' : '#FFFFFF' })
    }
    dust(world.x, 0.02, world.z, came.perfect ? 9 : 5, color)
    keepRun()
  }

  function dust(x, y, z, count, color) {
    if (calm.matches) return
    for (let i = 0; i < count; i++) {
      const a = (i + Math.random() * 0.6) / count * Math.PI * 2
      const d = 0.34 + Math.random() * 0.26
      effects.push({ kind: 'dot', at: now, long: 0.36 + Math.random() * 0.2, x, y, z, dx: Math.cos(a) * d, dy: 0.16 + Math.random() * 0.22, dz: Math.sin(a) * d, fall: 0.3, size: 0.026 + Math.random() * 0.024, color })
    }
  }

  function drop() {
    const t = now - fall.at
    const p = clamp(t / fall.long, 0, 1)
    const slip = clamp((t - fall.tip * 0.3) / (fall.long * 0.7), 0, 1)
    hero.x = lerp(fall.from.x, fall.end.x, slip)
    hero.z = lerp(fall.from.z, fall.end.z, slip)
    const down = clamp((t - fall.tip) / (fall.long - fall.tip), 0, 1)
    hero.y = -HEIGHT * down * down
    hero.tilt = fall.tip ? Math.sin(p * Math.PI) * 0.5 * fall.turn : 0
    hero.squash = 0
    hero.stretch = 0
    hero.mood = 'wide'
    hero.look *= 0.8
    if (p < 1) return
    if (!fall.hit) {
      fall.hit = true
      dust(hero.x, -HEIGHT + 0.03, hero.z, 10, mix(painter.ground(scene), painter.dark ? '#FFFFFF' : '#3A3A78', 0.32))
    }
    const s = t - fall.long
    hero.squash = 0.86 + Math.exp(-s * 8) * Math.cos(s * 24) * 0.3
    hero.mood = 'flat'
    if (state === 'falling' && s > 0.55) finish()
  }

  function rest() {
    const seconds = now - landedAt
    const kind = world.here.kind
    if (seconds > 0.45 && now >= nextDot) {
      if (kind === 'mug') {
        nextDot = now + 0.42
        effects.push({ kind: 'steam', at: now, long: 1.2, x: world.here.x + (Math.random() - 0.5) * 0.5, y: 0.08, z: world.here.z + (Math.random() - 0.5) * 0.5 })
      } else {
        nextDot = now + 0.5
        effects.push({ kind: 'note', at: now, long: 1.3, x: world.here.x + 0.22, y: 0.22, z: world.here.z - 0.22, turn: Math.random() * 6, color: inkColor() })
      }
    }
    const got = world.rest(seconds)
    if (!got) return
    gladUntil = now + 1.4
    if (kind === 'record') {
      musicUntil = now + 1.9
      sound.tune()
    } else sound.treat()
    drawScore()
    effects.push({ kind: 'points', at: now, long: 1.2, x: world.x, y: 0.74, z: world.z, text: '+' + got, size: 0.36, color: painter.dark ? '#F6C964' : '#D9603F' })
    keepRun()
  }

  const paint = () => painter.frame({ world, hero, camera, now, effects, scene, level })

  // ---- a run: its end, its start, and what is kept ----

  let runTimer = 0
  function keepRun() {
    clearTimeout(runTimer)
    runTimer = setTimeout(() => space.storage.set('run', world.save()).catch(() => {}), 1200)
  }
  const dropRun = () => {
    clearTimeout(runTimer)
    space.storage.remove('run').catch(() => {})
  }
  const keep = () => space.storage.set('kept', { ...kept }).catch(() => {})
  const tell = () => {
    if (kept.best) space.ui.status(String(kept.best), words.say('line', kept.best)).catch(() => {})
  }

  function finish() {
    state = 'over'
    overAt = now
    record = world.score > kept.best
    kept.games += 1
    if (record) kept.best = world.score
    keep()
    dropRun()
    if (record) {
      tell()
      if (kept.joined) board.write(kept.best).catch(() => {}).then(refresh)
    }
    $('live').textContent = words.say('score', world.score)
    openPanel()
  }

  function restart() {
    world.reset()
    Object.assign(hero, { x: 0, y: 0, z: 0, down: false, mood: '' })
    fall = null
    effects = []
    scene = 0
    state = 'ready'
    landedAt = now - 9
    actedAt = now
    musicUntil = gladUntil = 0
    const to = middle()
    camera.x = to.x - 0.5
    camera.z = to.z - 0.5
    world.next.born = now
    closePanel()
    drawScore()
    $('intro').classList.toggle('gone', kept.games > 2)
    wake()
  }

  // ---- around the game: score, panel, buttons ----

  function cut(number) {
    const box = document.createElement('div')
    box.className = 'cut'
    for (const d of String(number)) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      svg.setAttribute('viewBox', '0 0 10.3 14')
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      path.setAttribute('d', DIGITS[d])
      svg.append(path)
      box.append(svg)
    }
    return box
  }

  function drawScore() {
    $('points').replaceChildren(...cut(world.score).children)
    const best = Math.max(kept.best, world.score)
    $('best').textContent = best ? words.say('best', best) : ''
  }

  function openPanel() {
    $('panel').hidden = false
    $('ranks').setAttribute('aria-expanded', 'true')
    drawPanel()
    refresh()
    wake()
  }

  function closePanel() {
    $('panel').hidden = true
    $('ranks').setAttribute('aria-expanded', 'false')
    wake()
  }

  function drawPanel() {
    const over = state === 'over'
    $('panel').classList.toggle('over', over)
    if (over) {
      const side = document.createElement('span')
      side.className = record ? 'side new' : 'side'
      side.textContent = record ? words.say('record') : words.say('best', kept.best)
      const number = cut(world.score)
      number.setAttribute('role', 'img')
      number.setAttribute('aria-label', words.say('score', world.score))
      $('heading').replaceChildren(number, side)
    } else $('heading').textContent = words.say('board')
    $('close').hidden = over
    $('again').hidden = !over
    drawBoard()
  }

  function drawBoard() {
    const rows = board.rows
    const mine = kept.joined ? rows.findIndex(r => r.key === board.id) : -1
    const top = rows.slice(0, 5).map((r, i) => [r, i])
    if (mine >= 5) top[4] = [rows[mine], mine]
    $('list').replaceChildren(...top.map(([r, i]) => {
      const li = document.createElement('li')
      for (const text of [i + 1, i === mine ? words.say('you') : r.name, r.best]) {
        const cell = document.createElement('span')
        cell.textContent = text
        li.append(cell)
      }
      li.classList.toggle('me', i === mine)
      return li
    }))
    $('empty').hidden = rows.length > 0
    $('joining').hidden = kept.joined || !board.open || !kept.best
    $('leave').hidden = !kept.joined
  }

  let reading = null
  function refresh() {
    if ($('panel').hidden || reading) return
    reading = board.read().catch(() => {}).then(() => {
      reading = null
      drawBoard()
    })
  }

  function speak() {
    for (const [id, key] of [['hold', 'hold'], ['more', 'keys'], ['again', 'again'], ['boardTitle', 'board'], ['empty', 'empty'], ['join', 'join'], ['joinNote', 'joinNote'], ['leave', 'leave']]) $(id).textContent = words.say(key)
    $('title').textContent = words.say('title')
    $('stage').setAttribute('aria-label', words.say('hold'))
    for (const [id, key] of [['sound', 'sound'], ['ranks', 'board'], ['close', 'close']]) {
      $(id).title = words.say(key)
      $(id).setAttribute('aria-label', words.say(key))
    }
    const lang = words.lang
    words.use(words.next())
    $('lang').textContent = words.say('lang')
    words.use(lang)
    drawScore()
    if (!$('panel').hidden) drawPanel()
  }

  // ---- hands ----

  const stage = $('stage')
  let held = null
  stage.addEventListener('pointerdown', e => {
    if (e.button || held !== null) return
    e.preventDefault()
    stage.focus({ preventScroll: true })
    held = e.pointerId
    try { stage.setPointerCapture(held) } catch { /* the pointer is already gone */ }
    press(e.timeStamp)
  })
  const let_go = e => {
    if (e.pointerId !== held) return
    held = null
    if (e.type === 'pointercancel') cancel()
    else release(e.timeStamp)
  }
  stage.addEventListener('pointerup', let_go)
  stage.addEventListener('pointercancel', let_go)
  stage.addEventListener('contextmenu', e => e.preventDefault())

  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Escape') {
      if (state === 'winding') cancel()
      else if (state !== 'over' && !$('panel').hidden) closePanel()
      return
    }
    if (e.target.closest?.('button')) return
    if (e.key === 'Enter' && state === 'over') return press()
    if (e.key !== ' ') return
    e.preventDefault()
    if (!e.repeat) press(e.timeStamp)
  })
  addEventListener('keyup', e => { if (e.key === ' ') release(e.timeStamp) })
  addEventListener('blur', () => {
    held = null
    cancel()
  })

  $('again').addEventListener('click', () => {
    restart()
    stage.focus({ preventScroll: true })
  })
  $('close').addEventListener('click', closePanel)
  $('ranks').addEventListener('click', () => {
    if (state === 'over') return
    if ($('panel').hidden) openPanel()
    else closePanel()
  })
  $('sound').addEventListener('click', () => {
    kept.sound = !kept.sound
    sound.set(kept.sound)
    $('sound').setAttribute('aria-pressed', String(kept.sound))
    sound.land(1)
    keep()
  })
  $('join').addEventListener('click', async () => {
    try {
      await board.write(kept.best)
      kept.joined = true
      keep()
      await board.read()
    } catch { space.ui.toast(words.say('failed')) }
    drawBoard()
  })
  $('leave').addEventListener('click', async () => {
    try {
      await board.leave()
      kept.joined = false
      keep()
      await board.read()
    } catch { space.ui.toast(words.say('failed')) }
    drawBoard()
  })
  $('lang').addEventListener('click', () => {
    kept.lang = words.next()
    words.use(kept.lang)
    keep()
    speak()
    tell()
  })

  // ---- the window ----

  function fit() {
    painter.size(innerWidth, innerHeight)
    if (ready) paint()
    wake()
  }
  function dress(theme) {
    painter.dark = !!theme.dark
    if (ready) paint()
  }
  function look(on) {
    shown = on
    if (on) return wake()
    cancel()
    sound.hush()
    clearTimeout(nap)
    cancelAnimationFrame(frame)
    frame = 0
  }

  async function start() {
    dress(space.ui.theme)
    shown = space.ui.visible()
    space.ui.onTheme(dress)
    space.ui.onVisible(look)
    space.ui.onLocale?.(() => {
      if (kept.lang || !ready) return
      words.use(words.detect())
      speak()
    })
    addEventListener('resize', fit)
    const [saved, run] = await Promise.all([
      space.storage.get('kept').catch(() => null),
      space.storage.get('run').catch(() => null),
      board.start().catch(() => {}),
    ])
    if (saved) for (const k in kept) if (typeof saved[k] === typeof kept[k]) kept[k] = saved[k]
    words.use(kept.lang || words.detect())
    sound.set(kept.sound)
    $('sound').setAttribute('aria-pressed', String(kept.sound))
    if (world.load(run)) {
      for (const t of [world.here, world.next]) Object.assign(t, { k: 1, drop: 0, alpha: 1, born: undefined })
      scene = Math.floor(world.hops / SCENE_HOPS)
      $('title').classList.add('gone')
    }
    Object.assign(camera, middle())
    Object.assign(hero, { x: world.x, z: world.z })
    ready = true
    speak()
    fit()
    tell()
    space.storage.watch(refresh)
  }

  Hop.world = world
  start()
})()
