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

function raceAmbre(input) {
  const r = start('race', 'ambre')
  while (!r.finished && r.time < 100) {
    advance(r, input(r))
    const offset = r.x - centre(r.s)
    assert.ok(Math.abs(offset) <= width(r.s, Math.sign(offset)) + 0.01)
    assert.ok(r.y >= height(r.x, r.s) - 1e-6)
  }
  assert.equal(r.s, finish)
  return r
}

test('Col d’Ambre closes the race at the line and restarts the clock on a new run', () => {
  const r = raceAmbre((r) => ({ turn: follow(r) }))
  assert.ok(r.time > 35 && r.time < 65, r.time)
  const result = { ...r }
  advance(r, { turn: 1 })
  assert.deepEqual(r, result)
  assert.equal(start().time, 0)
})

test('a rider following the markers can clear each pair', () => {
  const r = raceAmbre((r) => {
    const gate = gates[r.next]
    return { turn: gate ? Math.max(-1, Math.min(1, (gate.x - r.x - r.heading * r.speed * 0.62) * 0.25)) : 0 }
  })
  assert.equal(r.hits, gates.length)
  assert.ok(icy(centre(600), 600))
})

test('the Col d’Ambre runout fits a late jump without changing the race result', () => {
  const r = raceAmbre((r) => ({ turn: follow(r), jump: r.s > finish - 4 }))
  const result = score(r)
  assert.ok(r.air)
  for (let i = 0; i < 4 / dt; i++) coast(r)
  assert.equal(score(r), result)
  assert.ok(r.s > finish + 5 && r.s < finish + 65)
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

test('a clean gate starts a combo, a miss resets it and another hit settles the penalty', () => {
  const r = slalom([0, 8, 0].map((x, i) => ({ s: i + 1, x })))
  for (const [next, combo, penalty] of [[1, 1, 0], [2, 0, 0], [3, 1, 2]]) {
    while (r.next < next && !r.finished) advance(r, {})
    assert.equal(r.next, next)
    assert.equal(r.chain, combo)
    assert.equal(score(r), r.time + penalty)
    if (r.passed) assert.equal(r.move, 'Gate')
  }
})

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

test('Col d’Ambre leaves room to jump the opening boulder before the first gate', () => {
  const r = start('race', 'ambre')
  const rock = r.course.hazards[0]
  assert.equal(rock.type, 'rock')
  assert.equal(rock.x, r.x)
  while (r.s < rock.s - 8 && r.time < 4) advance(r, { tuck: r.s > 12 })
  assert.ok(canPop(r))
  advance(r, { jump: true })
  while (r.air && r.s < gates[0].s) advance(r, {})
  assert.ok(r.s > rock.s + rock.radius && r.s < gates[0].s)
  assert.equal(r.collisions, 0)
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

test('Col d’Ambre leaves a landing and a second run-in between its first two kickers', () => {
  const r = start('freestyle', 'ambre')
  const [first, second] = r.course.jumps
  while (!r.air && r.s < first.s + 1 && r.time < 5) advance(r, {})
  assert.ok(Math.abs(r.s - first.s) < 1)
  let trickTime = 0
  while (r.air && r.s < second.s) {
    if (canTrick(r)) trickTime += dt
    advance(r, { grab: r.air < 0.6 })
  }
  assert.ok(trickTime > 0.9)
  assert.ok(second.s - r.s > 50)
  assert.ok(r.points > 0)
  assert.equal(score(r), r.points)
  assert.equal(r.next, 0)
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

test('Col d’Ambre marks the first takeoff at 55 m in Freestyle and 108 m in timed modes', () => {
  for (const mode of ['freestyle', 'freeride', 'race']) {
    const r = start(mode)
    const lip = mode === 'freestyle' ? 55 : 108
    assert.equal(r.course.jumps[0].s, lip)
    r.s = lip - 2
    r.x = centre(lip)
    assert.ok(canPop(r))
    assert.ok(!canPop({ ...r, s: lip - 15 }))
    assert.ok(!canPop({ ...r, x: r.x + 14 }))
  }
})
