import { follow } from './driving.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  start,
  advance,
  coast,
  score,
  dt,
  finish,
  centre,
  width,
  height,
  gates,
  icy,
  canPop,
  canTrick,
} from '../src/run.js'

function ride(input, time = 100) {
  const r = start()
  let flight = 0,
    peak = 0
  while (!r.finished && r.time < time) {
    advance(r, input(r))
    assert.ok(Math.abs(r.x - centre(r.s)) <= width(r.s, Math.sign(r.x - centre(r.s))) + 0.01)
    assert.ok(r.y >= height(r.x, r.s) - 1e-6)
    if (r.air) flight += dt
    peak = Math.max(peak, r.y - height(r.x, r.s))
  }
  return { r, flight, peak }
}

test('gravity carries the rider through the finish, including natural air off lips', () => {
  const { r, flight, peak } = ride((r) => ({ turn: follow(r) }))
  assert.equal(r.s, finish)
  assert.ok(r.time > 35 && r.time < 65, r.time)
  assert.ok(flight > 1 && peak > 0.6 && peak < 6, String([flight, peak]))
  const result = { ...r }
  advance(r, { turn: 1 })
  assert.deepEqual(r, result)
  assert.equal(start().time, 0)
})
test('carving moves across the fall line, edge braking sheds speed', () => {
  const free = ride(() => ({}), 1.65).r
  for (const turn of [-1, 1]) {
    const { r } = ride(() => ({ turn }), 1.65)
    assert.ok((r.x - free.x) * turn > 4)
    assert.ok(r.speed < free.speed)
    const stopped = ride(() => ({ turn }), 6).r
    assert.ok(stopped.s < 45 && stopped.blocked === turn && !stopped.speed)
  }
  assert.ok(ride(() => ({ brake: true }), 1.65).r.speed < free.speed * 0.6)
})
test('one jump per grounded press, land and settle', () => {
  const { r, flight, peak } = ride((r) => ({ jump: r.time > 0.6 && r.time < 0.9 }), 2.5)
  assert.ok(peak > 0.6 && peak < 2)
  assert.ok(flight > 0.6 && flight < 1.3, flight)
  assert.ok(!r.air)
})
test('a rider following the markers can clear each pair', () => {
  const { r } = ride((r) => {
    const gate = gates[r.next]
    return { turn: gate ? Math.max(-1, Math.min(1, (gate.x - r.x - r.heading * r.speed * 0.62) * 0.25)) : 0 }
  })
  assert.equal(r.hits, gates.length)
  assert.ok(icy(centre(600), 600))
})

test('coasts and settles past the finish even after a late jump, keeping the score', () => {
  const { r } = ride((r) => ({ turn: follow(r), jump: r.s > 1016 }))
  const result = r.time
  assert.ok(r.air)
  for (let i = 0; i < 4 / dt; i++) coast(r)
  assert.equal(r.time, result)
  assert.equal(r.air, 0)
  assert.equal(r.speed, 0)
  assert.ok(r.s > finish + 5 && r.s < finish + 65)
  assert.equal(r.y, height(r.x, r.s))
})

test('crossing the edge of a gate only counts once and keeps misses pending', () => {
  for (const [offset, hits] of [
    [3, 1],
    [4, 0],
  ]) {
    const r = start()
    r.x = gates[0].x + offset
    r.s = gates[0].s - 0.01
    r.y = height(r.x, r.s)
    for (let i = 0; i < 20; i++) advance(r, {})
    assert.equal(r.next, 1)
    assert.equal(r.hits, hits)
    assert.equal(r.pendingGates, 1 - hits)
    assert.equal(score(r), r.time)
  }
})

function slalom(gates, finish = 8) {
  return start('race', {
    ...start().course,
    height: () => 0,
    centre: () => 0,
    width: () => 20,
    hazards: [],
    gates,
    finish,
  })
}

test('a clean gate immediately charges all outstanding misses once, then the finish settles the rest', () => {
  const r = slalom([7, -7, 0, 0, -7, 0, 7].map((x, i) => ({ s: i + 1, x })))
  for (const [s, hits, pending, seconds, charge] of [
    [1, 0, 1, 0, 0],
    [2, 0, 2, 0, 0],
    [3, 1, 0, 4, 4],
    [4, 2, 0, 4, 0],
    [5, 2, 1, 4, 0],
    [6, 3, 0, 6, 2],
    [7, 3, 1, 6, 0],
    [8, 3, 0, 8, 2],
  ]) {
    while (r.s < s) advance(r, {})
    assert.equal(r.hits, hits)
    assert.equal(r.pendingGates, pending)
    assert.equal(r.splitPenalty, charge)
    assert.equal(score(r), r.time + seconds)
  }
  const final = score(r)
  advance(r, {})
  coast(r)
  assert.equal(score(r), final)
})

test('a shortcut cannot erase skipped gates or count them as hits at the new position', () => {
  const r = slalom([
    { s: 1, x: 0 },
    { s: 2, x: 0 },
    { s: 3, x: 0 },
  ])
  r.s = 2.98
  advance(r, {})
  assert.deepEqual([r.next, r.hits, r.pendingGates], [3, 1, 0])
  assert.equal(score(r), r.time + 4)
})

test('a fast diagonal crosses each gate at its own position within a tick', () => {
  const r = slalom([
    { s: 0.02, x: 0 },
    { s: 0.1, x: 0 },
  ])
  Object.assign(r, { x: 3.55, speed: 28, heading: 0.7, board: 0.7 })
  advance(r, {})
  assert.deepEqual([r.next, r.hits, r.passed, r.pendingGates], [2, 1, false, 1])
})

test('skipping the whole course still pays for every gate at the line', () => {
  const r = slalom(
    [
      { s: 1, x: 8 },
      { s: 2, x: -8 },
      { s: 2.02, x: 8 },
    ],
    2.03,
  )
  while (!r.finished) advance(r, {})
  assert.equal(r.hits, 0)
  assert.equal(r.next, 3)
  assert.equal(score(r), r.time + 6)
})

test('the glacier gives a slower edge response than powder', () => {
  function steerAt(s) {
    const x = centre(s)
    const y = height(x, s)
    const speed = 16
    const vy = (height(x, s + dt * speed) - y) / dt
    const r = { ...start(), x, y, s, speed, vy }
    for (let i = 0; i < 30; i++) advance(r, { turn: 1 })
    assert.equal(r.air, 0)
    return r
  }
  const ice = steerAt(600)
  const powder = steerAt(300)
  assert.ok(ice.ice && !powder.ice)
  assert.ok(ice.heading < powder.heading * 0.75)
})

test('a second jump input in midair adds no impulse', () => {
  const r = start()
  advance(r, { jump: true })
  const free = { ...r }
  for (let i = 0; i < 40; i++) {
    advance(r, { jump: true })
    advance(free, {})
  }
  assert.ok(r.air)
  assert.equal(r.vy, free.vy)
  assert.equal(r.y, free.y)
})

test('linking two clean carves earns speed, holding an edge does not', () => {
  const change = ride((r) => ({ turn: r.time < 0.52 ? 1 : -1 }), 0.97).r
  const held = ride(() => ({ turn: 1 }), 0.97).r
  assert.ok(change.speed > held.speed + 1.5)
  assert.ok(change.boost > 0)
  assert.equal(held.boost, 0)
})

test('a linked carve pays out progressively through the next half second', () => {
  const r = start('freeride')
  r.speed = 55 / 3.6
  let earned, speed
  for (let i = 0; i < 180; i++) {
    const before = r.speed
    advance(r, { turn: r.time < 0.52 ? 1 : -1 })
    if (!earned && r.move === 'Carve') {
      earned = r.time
      speed = before
      assert.equal(r.chain, 1)
    }
    assert.ok(r.speed - before < 14 * dt, 'unexpected speed step of ' + (r.speed - before) * 3.6 + ' km/h')
    if (!earned) continue
    const age = r.time - earned
    if (age < 0.1) assert.ok(r.speed < speed + 1)
    if (age > 0.2 && age < 0.25) assert.ok(r.speed > speed + 1 && r.speed < speed + 2.7)
    if (age > 0.53) assert.ok(r.speed > speed + 3.5)
  }
  assert.ok(earned && r.time - earned > 0.53)
})

test('overlapping rewards keep their full value on a flat glide and braking cancels the remaining push', () => {
  const r = start('race', {
    ...start().course,
    height: () => 0,
    centre: () => 0,
    drag: 0,
    gates: [
      { s: 1, x: 0 },
      { s: 2, x: 0 },
    ],
    hazards: [],
  })
  const initial = r.speed
  while (r.s < 2) advance(r, {})
  assert.equal(r.hits, 2)
  assert.equal(r.chain, 2)
  assert.ok(r.speed < initial + 1)
  const braking = { ...r }
  advance(braking, { brake: true })
  const slower = braking.speed
  assert.ok(slower < r.speed)
  for (let i = 0; i < 120; i++) {
    const before = r.speed
    advance(r, {})
    assert.ok(r.speed - before <= 12 * dt)
    advance(braking, {})
  }
  assert.ok(Math.abs(r.speed - initial - 4.22) < 1e-8)
  assert.equal(braking.speed, slower)
})

test('jumping a boulder earns speed instead of a collision', () => {
  const direct = ride(() => ({}), 2.7).r
  const clear = ride((r) => ({ tuck: r.s > 12 && r.s < 25, jump: r.s > 25 && canPop(r) }), 2.7).r
  assert.equal(direct.collisions, 1)
  assert.equal(clear.collisions, 0)
  assert.equal(clear.hazard, 1)
  assert.ok(clear.speed > direct.speed + 3)
})

test('commit to a spin early enough to land it', () => {
  const clean = start('freeride')
  while (clean.s < 104) advance(clean, { tuck: true })
  advance(clean, { jump: true })
  while (clean.air && !canTrick(clean)) advance(clean, {})
  assert.ok(canTrick(clean))
  const initialChain = clean.chain
  const late = { ...clean }
  while (late.air < 0.8 && late.air) advance(late, {})
  assert.ok(canTrick(late))
  while (clean.air) advance(clean, { spin: clean.spin < 0.96 ? 1 : 0 })
  while (late.air) advance(late, { spin: late.spin < 0.25 ? 1 : 0 })
  assert.equal(clean.move, '360')
  assert.equal(clean.chain, initialChain + 1)
  assert.equal(late.chain, 0)
  assert.ok(late.speed < clean.speed - 3)
  assert.ok((Math.abs(late.settle) * 180) / Math.PI > 75)
  assert.equal(late.move, 'Awful landing')
})

test('freeride has no missed gates or penalties, and flows faster than the race', () => {
  const free = start('freeride'),
    race = start('race')
  for (let i = 0; i < 120 * 6; i++) {
    advance(free, {})
    advance(race, {})
  }
  assert.ok(free.s > race.s)
  assert.equal(free.next, 0)
  assert.equal(score(free), free.time)
  assert.ok(free.speed > 20)
})

test('the park launches a rider high enough for a double spin and a grab', () => {
  const r = start('freestyle')
  let peak = 0
  while (r.s < 53) advance(r, { tuck: r.s > 38 })
  advance(r, { jump: true })
  assert.ok(r.air)
  while (r.air) {
    peak = Math.max(peak, r.y - r.course.height(r.x, r.s))
    advance(r, { spin: r.spin < 1.94 ? 1 : 0, grab: r.air < 0.85 })
    if (r.air) assert.equal(r.points, 0)
  }
  assert.ok(peak > 4)
  assert.match(r.move, /720/)
  assert.match(r.move, /Grab/)
  assert.ok(r.points > 1000)
  assert.equal(r.next, 0)
})

test('holding a grab through touchdown loses the trick', () => {
  const r = start('freestyle')
  while (!r.air && r.s < 90) advance(r, {})
  while (r.air) advance(r, { grab: true })
  assert.equal(r.points, 0)
  assert.equal(r.move, 'Rough landing')
})

test('the board cuts across its velocity then grips, releasing pressure when flat', () => {
  const r = start('freeride')
  for (let i = 0; i < 24; i++) advance(r, { turn: 1 })
  assert.ok(r.board > r.heading + 0.12)
  assert.ok(r.slip > 2 && r.pressure > 0.35)
  const speed = r.speed
  for (let i = 0; i < 18; i++) advance(r, { turn: -1 })
  assert.ok(r.board < r.heading && r.slip < 0)
  assert.ok(r.speed > speed * 0.85)
  for (let i = 0; i < 165; i++) advance(r, {})
  assert.ok(r.pressure < 0.15)
})
test('turning the board in the air cannot redirect the flight', () => {
  const r = start('freestyle')
  advance(r, { jump: true })
  const heading = r.heading
  for (let i = 0; i < 54; i++) advance(r, { turn: -1 })
  assert.ok(r.air)
  assert.equal(heading, r.heading)
  assert.equal(r.pressure, 0)
})

test('the chute pinches in, the glades offer a choice of lines and the ice has a powder shoulder', () => {
  assert.ok(width(200) < 9 && width(419) > 16)
  const { course } = start('freeride')
  for (const [a, b] of [
    [350, 530],
    [770, 990],
  ]) {
    const trees = course.hazards.filter((h) => h.s >= a && h.s <= b && h.type === 'tree')
    assert.ok(trees.length >= 9)
    for (const side of [-1, 1]) assert.ok(trees.some((h) => side * (h.x - centre(h.s)) > 4))
  }
  assert.ok(!icy(centre(600) - width(600) + 2, 600))
  for (const h of course.hazards)
    assert.ok(Math.abs(h.x - centre(h.s)) + h.radius < width(h.s), JSON.stringify(h))
})

test('there is a continuous carveable line through all freeride obstacles at speed', () => {
  const r = start('freeride')
  while (!r.finished && r.time < 55) {
    const aim = centre(r.s + 12)
    advance(r, { turn: Math.max(-1, Math.min(1, 0.19 * (aim - r.x - r.heading * r.speed * 0.53))) })
  }
  assert.equal(r.collisions, 0)
  assert.ok(r.finished && r.peak > 26)
})

test('snow sticks when carving powder and a fresh run starts dry', () => {
  const r = start('freeride'),
    straight = start('freeride')
  for (let i = 0; i < 320; i++) {
    advance(r, { turn: Math.sin(i * 0.029) })
    advance(straight, {})
  }
  assert.ok(r.snow > straight.snow && r.snow <= 1)
  assert.equal(start('freeride').snow, 0)
})

test('linking full edge turns keeps speed and contact through the glades', () => {
  const r = start('freeride')
  let flight = 0,
    wall = 0
  while (!r.finished && r.time < 80) {
    // Shorten the outside carve as the trail bends away.
    const aim = centre(r.s + 16) - r.x - r.heading * 18
    advance(r, { turn: Math.sign(Math.cos(r.time * 4.5) + 0.8 * aim) })
    if (r.air) flight += dt
    if (r.blocked) wall += dt
  }
  assert.ok(flight / r.time < 0.32, String(flight))
  assert.equal(wall, 0)
  assert.equal(r.collisions, 0)
  assert.ok(r.finished && r.time < 54, String(r.time))
  const passive = start('freeride')
  while (!passive.finished && passive.time < 80) advance(passive, { tuck: true })
  assert.ok(passive.time > r.time + 5)
})

test('release glides out of the carve, countersteering still changes edge quickly', () => {
  const r = start('freeride')
  for (let i = 0; i < 55; i++) advance(r, { turn: 1 })
  const reverse = { ...r },
    board = r.board
  for (let i = 0; i < 30; i++) {
    advance(r, {})
    advance(reverse, { turn: -1 })
  }
  assert.ok(r.board > board * 0.52)
  assert.ok(r.heading > 0.34)
  assert.ok(reverse.board < reverse.heading - 0.15 && reverse.heading < r.heading - 0.14)
  for (let i = 0; i < 105; i++) advance(r, {})
  assert.ok(r.board > 0.34 && Math.abs(r.board - r.heading) < 0.001)
})

test('a loaded ollie clears more snow than a tap', () => {
  const r = start('freeride')
  for (let i = 0; i < 65; i++) advance(r, { tuck: true })
  assert.ok(!r.air && r.tuck > 0.9)
  const tap = { ...r, tuck: 0 }
  advance(r, { jump: true })
  advance(tap, { jump: true })
  assert.ok(r.vy > tap.vy + 1)
  let time = 0
  while (tap.air && time < 2) {
    advance(tap, {})
    advance(r, {})
    time += dt
  }
  assert.ok(r.air && time < 0.76)
  assert.ok(r.tuck < 0.02)
})
test('preloading the first kicker increases airtime with a timed release', () => {
  function arc(charge) {
    const r = start('freestyle')
    while (r.s < 53) advance(r, { tuck: charge && r.s > 37 })
    advance(r, { jump: charge })
    while (!r.air && r.s < 60) advance(r, {})
    let peak = 0,
      duration = 0
    while (r.air && duration < 4) {
      duration += dt
      peak = Math.max(peak, r.y - r.course.height(r.x, r.s))
      advance(r, {})
    }
    return { duration, peak }
  }
  const natural = arc(false),
    loaded = arc(true)
  assert.ok(loaded.peak > natural.peak + 1.5)
  assert.ok(
    loaded.duration > natural.duration + 0.22 && loaded.duration < 2.1,
    JSON.stringify({ natural, loaded }),
  )
})

test('both axes rotate independently with no midair steering, and pay only on landing', () => {
  for (const sign of [-1, 1]) {
    const r = start('freestyle')
    while (!r.air && r.s < 70) advance(r, { turn: 0 })
    while (r.air && !canTrick(r)) advance(r, {})
    const heading = r.heading
    advance(r, { spin: sign, flip: -sign })
    assert.equal(r.spinInput, sign)
    assert.equal(r.flipInput, -sign)
    while (r.air) {
      assert.equal(r.points, 0)
      assert.equal(r.heading, heading)
      advance(r, { spin: Math.abs(r.spin) < 0.96 ? sign : 0, flip: Math.abs(r.flip) < 0.96 ? -sign : 0 })
    }
    assert.ok(r.points > 1000)
    assert.match(r.move, sign > 0 ? /360 \+ Backflip/ : /360 \+ Frontflip/)
  }
})
test('held directions carry through takeoff and continue past a full rotation', () => {
  const r = start('freestyle')
  while (r.s < 52) advance(r, { tuck: r.s > 35 })
  const held = { spin: -1, flip: 1 }
  advance(r, { ...held, jump: true })
  while (r.air && !canTrick(r)) advance(r, held)
  assert.equal(Math.abs(r.spin) + Math.abs(r.flip), 0)
  advance(r, held)
  assert.equal(r.spinInput, -1)
  assert.equal(r.flipInput, 1)
  while (r.air) advance(r, { spin: r.spin > -1.46 ? -1 : 0, flip: r.flip < 0.96 ? 1 : 0 })
  assert.equal(r.move, '540 + Frontflip')
})

test('landing a late flip upside down earns an awful landing', () => {
  const r = start('freestyle')
  while (!r.air && r.s < 60) advance(r, {})
  while (r.air && r.air < 0.8) advance(r, {})
  assert.ok(canTrick(r))
  while (r.air) advance(r, { flip: r.flip < 0.45 ? 1 : 0 })
  assert.equal(r.move, 'Awful landing')
  assert.equal(r.points, 0)
})

test('a tap after a grab keeps the combo until the next empty ramp landing', () => {
  const r = start('freestyle')
  while (r.s < 100 && !r.points) advance(r, { grab: canTrick(r) && r.air < 0.7 })
  assert.equal(r.award.name, 'Grab')
  const banked = r.points
  advance(r, { jump: true })
  assert.equal(r.move, '')
  assert.equal(r.award, null)
  while (r.air) {
    assert.ok(!canTrick(r))
    advance(r, {})
  }
  assert.equal(r.chain, 1)
  assert.equal(r.lastTrick, 'Grab')
  assert.equal(r.loss, null)
  assert.equal(r.points, banked)
  assert.equal(r.landings, 1)

  while (!r.air && r.s < 160) advance(r, {})
  assert.ok(r.air)
  while (r.air) advance(r, {})
  assert.equal(r.award, null)
  assert.equal(r.move, 'No trick')
  assert.equal(r.loss.multiplier, 1.25)
  assert.equal(r.loss.points, 0)
  assert.equal(r.landings, 1)
  assert.equal(r.points, banked)
})

test('Freestyle only banks completed tricks, rewards variety and reports the best landing', () => {
  const r = start('freestyle')
  // Put each approach on identical snow to isolate the score calculation.
  function attempt(spin, flip, grab = false) {
    const fresh = start('freestyle')
    for (const k of ['points', 'chain', 'bestChain', 'lastTrick', 'bestTrick', 'landings']) fresh[k] = r[k]
    Object.assign(r, fresh)
    while (r.s < 53) advance(r, { tuck: r.s > 38 })
    advance(r, { jump: true })
    while (r.air && !canTrick(r)) advance(r, {})
    while (r.air)
      advance(r, { spin: Math.abs(r.spin) < 0.96 ? spin : 0, flip: Math.abs(r.flip) < 0.96 ? flip : 0, grab })
    return r.award
  }
  attempt(0, 0)
  assert.equal(r.points, 0)
  const first = attempt(1, 0)
  assert.equal(first.multiplier, 1)
  const second = attempt(1, -1)
  assert.equal(second.multiplier, 1.25)
  assert.ok(second.points > first.points * 2)
  const repeat = attempt(1, -1)
  assert.equal(repeat.multiplier, 0.5)
  assert.equal(r.chain, 1)
  const before = r.points
  attempt(1, 1, true)
  assert.equal(r.points, before)
  assert.equal(r.chain, 0)
  assert.equal(r.landings, 3)
  assert.equal(r.bestTrick.points, second.points)
  assert.equal(r.bestTrick.name, '360 + Backflip')
  assert.equal(start('freestyle').bestTrick, null)
})

test('powder loads gradually and resists twisting the tail across the fall line', () => {
  const r = start('freeride')
  for (let i = 0; i < 24; i++) advance(r, { turn: 1 })
  assert.ok(r.board < 0.42 && r.heading < 0.12)
  for (let i = 0; i < 36; i++) advance(r, { turn: 1 })
  assert.ok(r.board > 0.54 && r.heading > 0.27)
  for (let i = 0; i < 14; i++) advance(r, { turn: -1 })
  assert.ok(r.board > 0.35)
})
test('a rotation takes more than half a second and a missed landing keeps momentum', () => {
  const r = start('freestyle')
  while (!canTrick(r) && r.s < 70) advance(r, {})
  advance(r, { spin: 1, flip: 1 })
  assert.ok(r.spin > 0 && r.flip > 0)
  for (let i = 0; i < 60; i++) advance(r, { spin: 1, flip: 1 })
  assert.ok(r.spin > 0.44 && r.spin < 0.67 && r.flip > 0.36 && r.flip < 0.62)
  const speed = r.speed
  while (r.air) advance(r, { grab: true })
  assert.equal(r.points, 0)
  assert.ok(r.speed >= speed * 0.84)
})

test('ordinary hops and absorbed rollers never enable figure keys', () => {
  for (const ride of ['board', 'skis', 'sled']) {
    const r = start('freestyle', 'ambre', ride)
    let peak = 0
    advance(r, { jump: true })
    while (r.s < 78) {
      if (r.air) {
        peak = Math.max(peak, r.y - r.course.height(r.x, r.s))
        assert.ok(!canTrick(r))
      }
      advance(r, { tuck: true, spin: 1, flip: -1, grab: true, jump: !!r.air })
      assert.equal(Math.abs(r.spin) + Math.abs(r.flip) + r.grabTime, 0)
    }
    assert.ok(peak > 0.5)
    assert.equal(r.points, 0)
  }
})

test('tricks need 1.75 m of clearance and close early on the descent', () => {
  const r = start('freestyle')
  while (r.s < 52) advance(r, { tuck: true })
  advance(r, { jump: true })
  const clearance = () => r.y - r.course.height(r.x, r.s)
  while (r.air && clearance() < 1.75) {
    assert.ok(!canTrick(r))
    advance(r, {})
  }
  assert.ok(canTrick(r))
  while (canTrick(r)) advance(r, {})
  assert.ok(clearance() > 1.75)
  while (r.air) advance(r, { spin: 1, flip: -1, grab: true, jump: true })
  assert.equal(r.points, 0)
  assert.equal(r.stumble, 0)
})

test('a tuck builds to 15% in four seconds, releases in one and cannot stack', () => {
  for (const ride of ['board', 'skis']) {
    // Same pitch at every distance, including when both riders reach their speed limits.
    for (const grade of [0.1, 0.5]) {
      const course = {
        ...start('freeride').course,
        height: (_, s) => -grade * s,
        centre: () => 0,
        hazards: [],
        jumps: [],
      }
      const upright = start('freeride', course, ride)
      const tucked = start('freeride', course, ride)
      const compare = (seconds, tuck) => {
        for (let i = 0; i < seconds / dt; i++) {
          advance(upright, {})
          advance(tucked, { tuck })
          assert.equal(tucked.air, 0)
        }
        return tucked.speed / upright.speed - 1
      }
      assert.ok(compare(0.25, true) < 0.01)
      const half = compare(1.75, true)
      assert.ok(half > 0.06 && half < 0.09)
      assert.ok(Math.abs(compare(2, true) - 0.15) < 0.001)
      assert.ok(Math.abs(compare(3, true) - 0.15) < 0.001)
      assert.ok(tucked.s > upright.s + 10)
      assert.ok(compare(0.1, false) > 0.12)
      const fading = compare(0.4, false)
      assert.ok(fading > 0.05 && fading < 0.1)
      assert.ok(compare(3, true) <= 0.15001)
      assert.ok(Math.abs(compare(1, false)) < 0.001)
    }
  }
})

test('a tucked rider keeps the ordinary gate reward and carries takeoff speed through a jump', () => {
  const r = start('race', {
    ...start().course,
    height: () => 0,
    centre: () => 0,
    drag: 0,
    hazards: [],
    gates: [{ s: 70, x: 0 }],
  })
  const speed = r.speed
  for (let i = 0; i < 8 / dt; i++) advance(r, { tuck: true })
  assert.equal(r.hits, 1)
  assert.ok(Math.abs(r.speed - (speed * 1.15 + 2)) < 1e-8)
  advance(r, { jump: true })
  const launch = r.speed
  assert.ok(r.air)
  while (r.air) {
    advance(r, {})
    assert.equal(r.speed, launch)
  }
  for (let i = 0; i < 1 / dt; i++) advance(r, {})
  assert.ok(r.speed < launch)
})

test('small drops keep the edge engaged, but a tap can still hop over them', () => {
  for (const ride of ['board', 'skis', 'sled']) {
    const r = start(
      'freeride',
      {
        ...start('freeride').course,
        centre: () => 0,
        height: (_, s) => -0.15 * s - 0.25 * Math.min(1, Math.max(0, (s - 5) / 0.6)),
      },
      ride,
    )
    while (r.s < 4.5) advance(r, {})
    const hop = { ...r }
    advance(hop, { jump: true })
    for (let i = 0; i < 30; i++) {
      advance(r, { turn: 1 })
      assert.equal(r.air, 0)
      assert.equal(r.y, r.course.height(r.x, r.s))
      advance(hop, {})
    }
    assert.ok(r.heading > 0.06 && r.pressure > 0.5)
    assert.ok(hop.air > 0.2)
  }
})

test('a ripple on a ramp cannot trigger an early takeoff from the drop beyond the lip', () => {
  const r = start('freeride', {
    ...start('freeride').course,
    centre: () => 0,
    height: (_, s) => {
      const dip = Math.min(0.1, Math.max(0, s - 4) / 3)
      const drop = Math.min(1.3, Math.max(0, s - 6.4) * 2)
      return -0.15 * s - dip - drop
    },
  })
  while (r.s < 6.4 && !r.air) advance(r, {})
  assert.ok(r.s >= 6.4, 'left the ramp early at ' + r.s)
  advance(r, {})
  assert.ok(r.air)
})

test('a long tuck releases on the approach to a lip, away from it the board stays down', () => {
  for (const mode of ['freestyle', 'freeride', 'race']) {
    const r = start(mode)
    const lip = mode === 'freestyle' ? 55 : 108
    r.s = lip - 2
    r.x = centre(lip)
    assert.ok(canPop(r))
    assert.ok(!canPop({ ...r, air: dt }))
    assert.ok(!canPop({ ...r, s: lip - 15 }))
    assert.ok(!canPop({ ...r, x: r.x + 14 }))
  }
})

test('the first park lip rewards timing without a sudden jump in launch height', () => {
  const approach = start('freestyle')
  while (approach.s < 44) advance(approach, { tuck: approach.s > 30 })
  function peakAt(distance) {
    const r = { ...approach }
    while (r.s < 55 - distance) advance(r, { tuck: true })
    advance(r, { jump: true })
    let peak = 0
    while (r.air) {
      peak = Math.max(peak, r.y - r.course.height(r.x, r.s))
      advance(r, {})
    }
    return peak
  }
  const peaks = [6, 5, 4, 3, 2].map(peakAt)
  assert.ok(peaks.at(-1) > peaks[0] + 2, JSON.stringify(peaks))
  for (let i = 1; i < peaks.length; i++) {
    const gain = peaks[i] - peaks[i - 1]
    assert.ok(gain > 0 && gain < 2, JSON.stringify(peaks))
  }
})

test('tucking gains speed but limits how far the rider can lean and carve', () => {
  function run(tuck) {
    const r = start('freeride')
    for (let i = 0; i < 120; i++) advance(r, { tuck })
    const approachSpeed = r.speed
    for (let i = 0; i < 72; i++) advance(r, { turn: 1, tuck })
    return { ...r, approachSpeed }
  }
  const upright = run(false),
    tucked = run(true)
  assert.ok(tucked.approachSpeed > upright.approachSpeed)
  assert.ok(tucked.heading > 0.08 && tucked.heading < upright.heading * 0.65)
  assert.ok(tucked.lean < upright.lean * 0.65)
  assert.ok(tucked.x < upright.x * 0.65)
})

test('holding a tuck absorbs natural jumps in every mode without killing forward speed', () => {
  for (const mode of ['freeride', 'race', 'freestyle']) {
    const lip = mode === 'freestyle' ? 55 : 108
    const approach = start(mode)
    // Take the centre of the jump. On the shallow shoulders a tuck can absorb it completely.
    while (approach.s < lip - 14) advance(approach, { turn: follow(approach) })
    function arc(tuck) {
      const r = { ...approach }
      while (!r.air && r.s < lip + 1) advance(r, { tuck })
      assert.ok(r.air)
      const speed = r.speed
      let peak = 0,
        duration = 0
      while (r.air && duration < 3) {
        peak = Math.max(peak, r.y - r.course.height(r.x, r.s))
        duration += dt
        advance(r, { tuck })
      }
      assert.equal(r.air, 0)
      assert.ok(r.speed >= speed - 0.01)
      return { peak, duration, impact: r.impact, tuck: r.tuck }
    }
    const natural = arc(false),
      low = arc(true)
    const details = JSON.stringify({ mode, natural, low })
    assert.ok(low.peak < natural.peak * 0.8, details)
    assert.ok(low.duration < natural.duration * 0.8, details)
    assert.ok(low.impact < natural.impact * 0.65, details)
    assert.ok(low.tuck > 0.9)
  }
})

test('a last-moment tuck cushions the landing immediately without a new rotation', () => {
  const r = start('freestyle')
  while (!canTrick(r) && r.s < 65) advance(r, {})
  assert.ok(canTrick(r))
  const upright = { ...r }
  while (upright.air) advance(upright, {})
  while (r.time < upright.time - 0.1) advance(r, {})
  assert.ok(r.air && !canTrick(r))
  advance(r, { tuck: true })
  assert.ok(r.tuck > 0)
  while (r.air) advance(r, { tuck: true })
  assert.ok(r.impact < upright.impact * 0.7)
  assert.equal(r.time, upright.time)
  assert.equal(r.points, 0)
})

test('staying tucked cushions touchdown without changing the flight or saving a held grab', () => {
  const r = start('freestyle')
  while (!canTrick(r) && r.s < 65) advance(r, {})
  assert.ok(canTrick(r))
  const tucked = { ...r }
  const missed = { ...r }
  while (r.air) {
    advance(r, {})
    advance(tucked, { tuck: true })
    advance(missed, { tuck: true, grab: true })
    assert.equal(tucked.y, r.y)
    assert.equal(tucked.air, r.air)
  }
  assert.ok(tucked.impact < r.impact * 0.65)
  assert.equal(missed.move, 'Rough landing')
  assert.equal(missed.impact, 1)
  assert.equal(missed.points, 0)
})

test('the edge of the course cannot steer a neutral rider on flat snow', () => {
  for (const side of [-1, 1]) {
    const r = start('freeride')
    r.course = { ...r.course, height: () => 0, centre: () => 0, width: () => 12 }
    r.x = side * 11
    r.y = r.vy = 0
    for (let i = 0; i < 60; i++) advance(r, {})
    assert.equal(r.board, 0)
    assert.equal(r.x, side * 11)
  }
})

test('a crossfall changes downhill acceleration without steering a flat board', () => {
  for (const side of [-1, 1]) {
    const r = start('freeride')
    const grade = (x, s) => side * 0.35 * x - 0.4 * s
    r.course = { ...r.course, height: grade, centre: () => 0, width: () => 12 }
    r.y = 0
    r.vy = -0.4 * r.speed
    const initial = r.speed
    for (let i = 0; i < 120; i++) advance(r, {})
    assert.ok(r.speed > initial)
    assert.equal(r.x, 0)
    assert.equal(r.heading, 0)
  }
})
