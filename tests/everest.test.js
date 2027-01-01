import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createModelBuilder } from '@nbonamy/3d'
import { advance, canPop, canTrick, clamp, start } from '../src/run.js'
import { buildTour, decode } from '../src/tour/course.js'
import { everest, landmarks } from '../src/tour/everest.js'

const data = decode(gunzipSync(readFileSync(new URL('../src/tour/data/everest.bin', import.meta.url))))
const c = buildTour(data, 'freeride', everest)
const altitude = (s) => c.height(c.centre(s), s)

test('Everest follows the Southeast Ridge, South Col and Western Cwm to the Khumbu Glacier', () => {
  assert.equal(Math.round(c.height(0, 0)), 8849)
  assert.ok(Math.abs(altitude(c.finish) - 5364) < 3)
  assert.equal(c.lifts.length, 0)
  assert.deepEqual(everest.groomedRuns, [])
  // Local east/north metres. Allow for the seasonal camp sites and the
  // differences between the survey stations and the playable line.
  let previous = -1
  for (const [e, n, z, tolerance] of [
    [0, 0, 8849, 65],
    [386, -605, 8430, 160],
    [415, -1790, 7945, 210],
    [-500, -2110, 7250, 220],
    [-2260, -782, 6464, 140],
    [-4650, -116, 6050, 250],
    [-5400, 1150, 5650, 360],
    [-6700, 1400, 5364, 40],
  ]) {
    const { s } = c.locate(e, n)
    const p = c.world(c.centre(s), s)
    assert.ok(s > previous && Math.hypot(p.e - e, p.n - n, altitude(s) - z) < tolerance, 'missed ' + z)
    previous = s
  }
})

test('Everest drops away immediately, flattens in the Cwm and leaves both banks open', () => {
  assert.ok(altitude(0) - altitude(20) > 7)
  assert.ok(altitude(960) - altitude(1520) > 300)
  assert.ok(altitude(6000) - altitude(8000) < 280)
  assert.ok(altitude(9700) - altitude(11600) > 440)
  assert.ok(c.width(0) < 6 && c.width(7000) > 29 && c.width(9900) < 20)
  for (const side of [-1, 0, 1]) {
    let low = Infinity
    for (let s = 0; s <= c.finish; s += 2) {
      const z = c.height(c.centre(s) + side * c.width(s, side), s)
      low = Math.min(low, z)
      assert.ok(z - low < 3.5, 'uphill bank on side ' + side + ' at ' + s)
    }
  }
})

test('Lhotse has four distinct tops separated by three high saddles', () => {
  const profile = []
  for (let east = 704; east <= 1808; east += 16) {
    let high = -Infinity
    for (let north = -3808; north <= -2464; north += 16)
      high = Math.max(high, c.ground(east, north))
    profile.push(high)
  }
  const turns = profile.filter((z, i) =>
    i === 0 || i === profile.length - 1 || (z - profile[i - 1]) * (z - profile[i + 1]) > 0,
  )
  assert.deepEqual(turns.map(Math.round), [8516, 8345, 8410, 8335, 8372, 8310, 8382])
})

test('Everest inside lines cut across the powder and return to the route without steering', () => {
  for (const [from, , to, side] of everest.cuts) {
    const a = c.world(c.centre(from), from)
    const b = c.world(c.centre(to), to)
    const angle = Math.atan2(b.e - a.e, b.n - a.n)
    const r = start('freeride', c)
    r.s = from
    r.x = c.centre(from)
    r.y = altitude(from)
    r.board = r.heading = angle - a.bearing
    r.speed = 31
    r.vy = r.speed * (c.ground(a.e + Math.sin(angle), a.n + Math.cos(angle)) - r.y)
    let extra = 0
    while (r.s < to && r.time < 25) {
      advance(r, {})
      const offset = (r.x - c.centre(r.s)) * Math.sign(side)
      extra = Math.max(extra, offset - c.width(r.s))
      assert.ok(!r.blocked && r.speed > 12, 'bank on the cut from ' + from)
    }
    assert.ok(extra > 2 && r.s >= to && Math.abs(r.x - c.centre(r.s)) < 0.5, 'cut from ' + from)
  }
})

test('Everest cornices, expedition camps and ice towers stand outside the powder', () => {
  const b = createModelBuilder(64)
  landmarks(b, c, null, false)
  const { position, pigment } = b.finish().geometry.attributes
  const towers = new Set()
  // Sample the merged model, including the feet and the overhanging caps.
  for (let i = 0; i < position.count; i += 29) {
    const e = position.getX(i)
    const n = -position.getZ(i)
    const { x, s } = c.locate(e, n)
    const dx = x - c.centre(s)
    const side = Math.sign(dx)
    assert.ok(Math.abs(dx) > c.width(s, side), 'scenery inside the course at ' + s)
    if (s > 9500 && s < 11750 && pigment.getW(i) === 24 && position.getY(i) > c.ground(e, n) + 15)
      towers.add(side)
  }
  assert.equal(towers.size, 2)
})

// Follow the same visible targets as the World Tour replay test. Here the
// rider brakes for a clean Race and actually scores a grab on each jump.
for (const mode of ['race', 'freestyle']) {
  test('Everest ' + mode + ' allows a clean run on all three rides', () => {
    const course = buildTour(data, mode, everest)
    const race = mode === 'race'
    const targets = race ? course.gates : course.jumps.filter((j) => !j.roller)
    assert.ok(targets.length >= (race ? 230 : 40))
    for (const ride of ['board', 'skis', 'sled']) {
      const r = start(mode, course, ride)
      let next = 0
      let jumped
      while (!r.finished && r.time < 900) {
        const target = targets[next]
        const aim = r.s + Math.max(14, r.speed * 0.95)
        const offset = target ? clamp(1 - (target.s - aim) / 42) * (target.x - course.centre(target.s)) : 0
        const x = course.centre(aim) + offset
        const bend = course.yaw(aim) - course.yaw(r.s)
        const turn = clamp(0.15 * (x - r.x - r.heading * r.speed * 0.47 + r.speed * bend * 0.55), -1, 1)
        const near = !race && target && target.s - r.s <= 12 && jumped !== target
        const jump = near && target.s - r.s <= 2.4 && canPop(r)
        if (jump) jumped = target
        const grab = jumped && r.s >= jumped.s && r.s < jumped.s + 22 && canTrick(r)
        advance(r, { turn, jump, grab, tuck: near && !jump, brake: race && r.speed > 16 })
        if (target && r.s >= target.s) next++
        if (r.blocked || r.speed <= 10) assert.fail(ride + ' lost its line at ' + r.s)
      }
      assert.ok(r.finished)
      assert.equal(race ? r.hits : r.landings, targets.length, ride)
    }
  })
}
