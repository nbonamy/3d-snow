import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createModelBuilder } from '@nbonamy/3d'
import { advance, canPop, canTrick, clamp, coast, dt, start } from '../src/run.js'
import { buildTour, decode } from '../src/tour/course.js'
import { landmarks, montblanc } from '../src/tour/montblanc.js'
import { follow } from './driving.js'

const terrain = decode(gunzipSync(readFileSync(new URL('../src/tour/data/montblanc.bin', import.meta.url))))
const course = buildTour(terrain, 'freeride', montblanc)
const elevation = (s) => course.height(course.centre(s), s)

test('the Aiguille du Midi pin sits on the observation terrace above the rock', () => {
  const midi = terrain.peaks.find((p) => p.name === 'Aiguille du Midi')
  assert.deepEqual(midi.at, terrain.landmarks.midi)
  assert.equal(terrain.sample(...midi.at), 3830)
  assert.equal(midi.offset, 12)
  assert.equal(midi.altitude, 3842)
})

test('Mont Blanc drops from the summit over both plateaux and past the old Glaciers stations', () => {
  assert.equal(terrain.finish, montblanc.finish)
  assert.ok(montblanc.expedition)
  assert.deepEqual(montblanc.groomedRuns, [])
  assert.ok(Math.abs(elevation(0) - 4807.47) < 1)
  assert.ok(elevation(0) - elevation(13) > 4, 'the summit lip hides the valley')
  assert.ok(elevation(0) - elevation(1000) > 500, 'lost the north face')
  assert.ok(elevation(0) - elevation(course.finish) > 3450)
  // Independent IGN BD TOPO names and building locations in the local grid.
  let previous = 0
  for (const [name, e, n, z, distance] of [
    ['Grand Plateau', -482, 1069, 4012, 65],
    ['Petit Plateau', -532, 2342, 3638, 70],
    ['Grands Mulets', -293, 3731, 3050, 110],
    ['La Jonction', -324, 4213, 2733, 70],
    ['Plan Glacier', 220, 4809, 2597, 85],
    ['Les Glaciers', 718, 6120, 2414, 80],
    ['La Para', 68, 7064, 1690, 100],
  ]) {
    const { x, s } = course.locate(e, n)
    assert.ok(s > previous && s < course.finish, name)
    assert.ok(Math.abs(x - course.centre(s)) < distance, name)
    assert.ok(Math.abs(elevation(s) - z) < 60, name)
    previous = s
  }
})

test('all the gates can be cleared in one run, including the two drops above Pic Wilson', () => {
  const c = buildTour(terrain, 'race', montblanc)
  const offset = (g) => g ? g.x - c.centre(g.s) : 0
  for (const ride of ['board', 'skis', 'sled']) {
    const r = start('race', c, ride)
    while (!r.finished && r.time < 600) {
      // Aim partway across each gate. Hold the keys for a tenth of a second
      // so small corrections can't hide an impossible turn after a crest.
      const a = c.gates[r.next - 1], b = c.gates[r.next]
      const s = r.s + Math.max(8, r.speed * 0.49)
      const t = clamp((s - (a?.s ?? 0)) / ((b?.s ?? c.finish) - (a?.s ?? 0)))
      const line = offset(a) + (offset(b) - offset(a)) * (1 - Math.cos(t * Math.PI)) / 2
      const p = c.world(r.x, r.s), q = c.world(c.centre(s) + 0.65 * line, s)
      const angle = Math.atan2(q.e - p.e, q.n - p.n) - p.bearing - r.heading
      const steer = 5 * angle - 0.43 * r.turn
      const input = { turn: Math.abs(steer) > 0.22 ? Math.sign(steer) : 0, brake: r.speed > 25 }
      for (let i = 0; i < Math.round(0.1 / dt) && !r.finished; i++) advance(r, input)
      if (b && r.s >= b.s) assert.ok(r.passed, ride + ' missed gate at ' + b.s)
    }
    assert.ok(r.finished && r.hits === c.gates.length && !r.collisions, ride)
  }
})

test('every Mont Blanc kicker allows a scored grab and an in-bounds landing on the same descent', () => {
  const c = buildTour(terrain, 'freestyle', montblanc)
  const ramps = c.jumps.filter((j) => !j.roller)
  assert.equal(ramps.length, montblanc.park.length)
  for (const ride of ['board', 'skis', 'sled']) {
    const r = start('freestyle', c, ride)
    let i = 0, takeoff, grabbed = false
    while (!r.finished && r.time < 600) {
      // Take the same approach as the Tour replay test, then hold a grab
      // until the landing window. Skip natural rolls between the kickers.
      const ramp = ramps[i]
      const s = r.s + Math.max(14, 0.95 * r.speed)
      const offset = ramp ? clamp(1 - (ramp.s - s) / 42) * (ramp.x - c.centre(ramp.s)) : 0
      const bend = c.yaw(s) - c.yaw(r.s)
      const aim = c.centre(s) + offset - r.x - r.heading * r.speed * 0.47 + r.speed * bend * 0.55
      const turn = clamp(0.15 * aim, -1, 1)
      const tuck = ramp && !takeoff && ramp.s - r.s <= 12
      const jump = tuck && ramp.s - r.s <= 2.4 && canPop(r)
      if (jump) takeoff = ramp
      const grab = !!takeoff && canTrick(r)
      if (grab && r.s < takeoff.s + 42) grabbed = true
      advance(r, { turn, jump, tuck: tuck && !jump, grab })
      if (ramp && r.s >= ramp.s) {
        assert.equal(takeoff, ramp, ride + ' missed ' + ramp.s)
        i++
      }
      if (grabbed && !r.air) {
        assert.equal(r.landings, i, ride + ' failed grab at ' + takeoff.s)
        assert.ok(Math.abs(r.x - c.centre(r.s)) < c.width(r.s), ride + ' landed wide at ' + r.s)
        takeoff = null
        grabbed = false
      }
    }
    assert.ok(r.finished && !r.collisions && r.points > 0, ride)
    assert.equal(r.landings, ramps.length, ride)
  }
})

test('mapped buildings and broken ice stand above the snow, outside the rideable shoulders', () => {
  const b = createModelBuilder(64)
  landmarks(b, course, () => {}, false)
  const { position, pigment } = b.finish().geometry.attributes
  const sites = new Map(Object.entries(terrain.landmarks).filter(([, p]) => p.length === 2))
  const flanks = new Set()
  for (let i = 0; i < position.count; i++) {
    const e = position.getX(i), n = -position.getZ(i), h = position.getY(i)
    assert.ok(Number.isFinite(e + n + h))
    for (const [site, [x, y]] of sites)
      if (Math.hypot(e - x, n - y) < 16 && h > course.ground(x, y) + 3) sites.delete(site)
    if (n > 7750 || Math.abs(e) > 1000 || h < course.ground(e, n) - 2) continue
    const { x, s } = course.locate(e, n)
    const dx = x - course.centre(s)
    const side = Math.sign(dx)
    assert.ok(Math.abs(dx) > course.width(s, side) + 1, 'scenery on the line at ' + s)
    if (pigment.getW(i) === 24 && s > 5120 && s < 6300 && h > course.ground(e, n) + 5)
      flanks.add(side)
  }
  assert.deepEqual([...sites.keys()], [])
  assert.equal(flanks.size, 2, 'missing ice on either side of the Bossons crossing')
  // The surface model includes the roofs. Don't grow trees through them.
  const [e, n] = terrain.landmarks.laPara
  for (let x = -18; x <= 18; x += 2)
    for (let y = -18; y <= 18; y += 2)
      if (Math.hypot(x, y) <= 18)
        assert.ok(terrain.sample(e + x, n + y, true) < 0.12, 'trees in La Para station')
})

test('the Bossons crossing carries all three rides without a tuck and leaves a complete braking run', () => {
  for (const ride of ['board', 'skis', 'sled']) {
    const r = start('freeride', course, ride)
    while (!r.finished && r.time < 600) {
      advance(r, { turn: follow(r) })
      if (r.s > 5000 && r.s < 8100) assert.ok(r.speed > 11, ride + ' lost glide at ' + r.s)
    }
    assert.ok(r.finished && !r.collisions, ride)
    for (let i = 0; i < 800; i++) coast(r)
    assert.ok(r.s < course.finish + terrain.runout && !r.air && !r.speed, ride + ' overran the finish')
  }
})
