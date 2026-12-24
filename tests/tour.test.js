import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { decode, buildTour } from '../src/tour/course.js'
import { gateRadius } from '../src/courses.js'
import { advance, canPop, canTrick, clamp, coast, dt, progress, start } from '../src/run.js'
import { recorder, validTrail } from '../src/arcade.js'
import { ghostPose } from '../src/ghost.js'
import { Heat } from '../src/duel.js'
import { follow } from './driving.js'

import { tour } from '../src/tour/index.js'
import { createModelBuilder } from '@nbonamy/3d'
import { Vector3, Vector4 } from 'three'
import { nightRun } from '../src/tour/hirafu.js'
import { lifts, spans } from '../src/tour/lifts.js'

const data = (id) =>
  decode(gunzipSync(readFileSync(new URL('../src/tour/data/' + id + '.bin', import.meta.url))))
const mountain = data('alphand')

test('Grand Serre to Chantemerle follows the surveyed ridge, lift lines and wide lower walls', () => {
  const c = buildTour(mountain, 'freeride')
  assert.ok(c.finish > 4150 && c.finish < 4400)
  assert.ok(Math.abs(c.height(0, 0) - 2483) < 6)
  assert.ok(Math.abs(c.height(0, c.finish) - 1349) < 6)
  assert.ok(c.width(c.finish - 160) >= 30)
  assert.ok(c.width(1600) < 19)
  assert.ok(mountain.lifts.some((l) => l.type === 'cable_car' && l.name === 'Serre Chevalier'))
  assert.ok(mountain.lifts.some((l) => l.name.includes('Ratier')))
  for (const [e, n, z] of [
    [33, 212, 2431],
    [781, 624, 2258],
    [1528, 1615, 1857],
    [2887, 2376, 1349],
  ]) {
    let nearest = Infinity
    for (let s = 0; s <= c.finish; s += 2) {
      const p = c.world(c.centre(s), s)
      nearest = Math.min(nearest, Math.hypot(p.e - e, p.n - n, c.height(c.centre(s), s) - z))
    }
    assert.ok(nearest < 12, 'missed surveyed junction by ' + nearest)
  }
})

test('the Serre Chevalier surface lifts have stations and moving platter poles', () => {
  const c = buildTour(mountain, 'freeride', tour.alphand)
  const tows = c.lifts.filter((l) => l.type === 'drag_lift' || l.type === 'platter')
  assert.equal(tows.length, 5)
  const stations = []
  const builder = createModelBuilder(64)
  const move = lifts(builder, { ...c, lifts: tows }, (_, name) => stations.push(name), false)
  for (const l of tows) {
    assert.equal(stations.filter((s) => s === l.name).length, 2, l.name)
    assert.ok(spans(l, c.ground).surface)
  }
  const model = builder.finish()
  const { position } = model.geometry.attributes
  const { e, n } = c.world(c.centre(2680), 2680)
  move(model, e, n, 0)
  const first = position.array.slice()
  move(model, e, n, 1)
  let moving = 0
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = -position.getZ(i)
    if (Math.hypot(x - e, y - n) > 55 || x === first[i * 3]) continue
    assert.ok(position.getY(i) > c.ground(x, y), 'platter below the snow')
    moving++
  }
  assert.ok(moving > 0, 'no moving Champcella tow beside the piste')
})

for (const settings of Object.values(tour)) {
  const { id, finish } = settings
  const grid = data(id)
  const c = buildTour(grid, 'freeride', settings)
  test(id + ' follows its elevation grid and keeps the lift carriers off the snow', () => {
    assert.equal(grid.id, id)
    assert.equal(finish, grid.finish)
    assert.ok(c.height(0, 0) > c.height(0, finish) + 300)
    const source = JSON.parse(readFileSync(new URL('../public/tour/' + id + '.json', import.meta.url)))
    assert.equal(c.lifts.length, source.lifts.length)
    for (let s = 0; s < finish; s += 4) {
      const x = c.centre(s),
        w = c.width(s)
      assert.ok(w >= 3 && w <= 98, 'unexpected half width ' + w)
      const p = c.world(x, s)
      const at = c.locate(p.e, p.n)
      assert.ok(Math.abs(at.x - x) < 0.25 && Math.abs(at.s - s) < 2, 'station ' + s + ' shifted to ' + at.s)
      for (const f of [-1, 0, 1]) {
        const h = c.height(x + f * w, s)
        assert.ok(Number.isFinite(h) && h > 0, 'bad elevation at ' + s)
      }
    }
    for (const l of c.lifts) {
      const { line, large, group } = spans(l, c.ground)
      assert.ok(group && line.length, 'missing lift geometry for ' + l.name)
      for (const seg of line)
        for (let f = 0; f <= 1; f += 0.025)
          for (const dir of [-1, 1]) {
            const [e, h, z] = seg.point(f, dir)
            assert.ok(h - c.ground(e, -z) > (large ? 7 : 4.4), 'grounded carrier on ' + l.name)
          }
    }
  })
  for (const mode of ['freeride', 'race', 'freestyle']) {
    const root = buildTour(grid, mode, settings)
    function check(course) {
      const { finish } = course
      if (mode === 'race') {
        assert.ok(course.gates.length > finish / 70)
        for (const g of course.gates) {
          assert.ok(Math.abs(g.x - course.centre(g.s)) + 3.6 <= course.width(g.s), 'gate off trail at ' + g.s)
        }
      }
      for (const ride of ['board', 'skis', 'sled']) {
        const r = start(mode, root, ride)
        const record = recorder()
        let popped = false
        let inReach = false
        const kickers = course.jumps.filter((j) => !j.roller)
        let ramp = 0
        while (!r.finished && r.time < finish / 7) {
          const at = r.s + Math.max(14, 0.95 * r.speed)
          const goal = mode === 'race' ? course.gates[r.next] : kickers[ramp]
          let line =
            course.centre(at) + (goal ? clamp(1 - (goal.s - at) / 42) * (goal.x - course.centre(goal.s)) : 0)
          if (course.direct && r.s > 210 && r.s < 288) line += 9
          const bend = course.yaw(at) - course.yaw(r.s)
          const turn = clamp(0.15 * (line - r.x - r.heading * r.speed * 0.47 + r.speed * bend * 0.55), -1, 1)
          const lip = mode === 'freestyle' && goal && goal.s - r.s <= 12
          const jump = lip && !popped && goal.s - r.s <= 2.4 && canPop(r)
          if (jump) popped = true
          const overRidge = root.fork && ramp && r.air && progress(r) < root.fork.merge
          advance(r, { turn, jump, tuck: lip && !popped })
          if (overRidge && !r.air)
            assert.ok(Math.abs(r.x - course.centre(r.s)) < course.width(r.s), ride + ' landed off piste at ' + r.s)
          if (id === 'caron' && mode === 'race' && goal === course.gates[2] && r.next === 3)
            assert.equal(r.hits, 3, ride + ' missed an opening gate')
          if (lip && r.s >= goal.s) {
            assert.ok(popped && Math.abs(r.x - goal.x) < goal.radius * 0.65, ride + ' missed ' + goal.s)
            if (ramp) assert.ok(inReach, ride + ' no trick height at ' + kickers[ramp - 1].s)
            ramp++
            popped = inReach = false
          }
          if (ramp && r.s - kickers[ramp - 1].s < 42 && canTrick(r)) inReach = true
          record(r)
        }
        assert.equal(r.s, finish, ride + ' stuck at ' + r.s)
        const trail = record(r)
        assert.ok(validTrail(trail, root), ride + ' replay')
        if (root.fork) {
          const ghost = ghostPose(trail.frames, root, 40, ride)
          assert.ok(ghost.course === course, ride + ' ghost on wrong piste')
          assert.equal(progress(r), root.finish)
          assert.ok(start(mode, r.course, ride).course === root, 'restart lost the fork')
        }
        if (mode === 'freestyle') assert.ok(ramp === kickers.length && inReach, ride + ' missed the park')
        if (mode === 'race') assert.ok(r.hits >= r.next * 0.25, ride + ' missed most gates')
        const end = r.time
        for (let i = 0; i < 800; i++) coast(r)
        assert.equal(r.time, end)
        assert.equal(r.speed, 0)
        assert.ok(Number.isFinite(r.y))
      }
    }
    test(id + ' ' + mode + ' can finish, coast and replay on all three rides', () => check(root))
    if (root.fork) test(id + ' ' + mode + ' via the loop on all three rides', () => check(root.fork.loop))
  }
}

test('Cime Caron cuts through the ridge and drops into the bowl beneath the tram', () => {
  const c = buildTour(data('caron'), 'race', tour.caron)
  const blue = c.gates[1]
  assert.equal(blue.s, 140)
  assert.equal(blue.x, c.centre(blue.s))
  const elevation = (s) => c.height(c.centre(s), s)
  assert.ok(c.lifts.some((l) => l.name === 'Cime Caron' && l.type === 'cable_car'))
  // Keep the summit start and the black run's pitch, skip the long traverse.
  assert.ok(elevation(0) - elevation(140) < 25)
  assert.ok(elevation(300) - elevation(800) > 225)
  assert.ok(c.width(410) < 16 && c.width(1040) > 30)
  const bowl = c.locate(245, 580)
  assert.ok(bowl.s < 1080 && Math.abs(bowl.x - c.centre(bowl.s)) < 15)
  assert.ok(elevation(0) - elevation(c.locate(122, 1875).s) > 830)
})

test('Caron has a signed fork with one start and a shared run to Saint-Martin', () => {
  const c = buildTour(data('caron'), 'race', tour.caron)
  const { split, merge, loop } = c.fork
  const extra = loop.finish - c.finish
  assert.ok(extra > 800 && extra < 900)
  assert.ok(loop.gates.length > c.gates.length)
  // Both a live rider and a replay must fit under the same gantry.
  for (const side of [-1, 1]) {
    assert.ok(c.width(split, side) < c.width(split) + 1)
    for (let s = 0; s <= split; s += 4) {
      assert.ok(Math.abs(c.width(s, side) - loop.width(s, side)) < 0.01)
    }
  }
  for (const s of [0, 140, split, merge, 7000, c.finish]) {
    const t = s <= split ? s : s + extra
    for (const x of [-10, 0, 10]) {
      const a = c.world(x, s)
      const b = loop.world(x, t)
      assert.ok(Math.hypot(a.e - b.e, a.n - b.n) < 0.02, 'split paths at ' + s)
      assert.ok(Math.abs(a.bearing - b.bearing) < 0.001)
    }
  }
  const ridge = loop.locate(500, 247)
  assert.ok(Math.abs(ridge.x - loop.centre(ridge.s)) < 12)
  assert.ok(loop.height(ridge.x, ridge.s) > 3020)
  assert.ok(loop.width(635) < 12 && loop.width(1910) > 30)
  assert.ok(Math.abs(loop.yaw(1320) - loop.yaw(720)) > 2.6)
  // From the bowl onwards, a rider on either line scores the same flags.
  const gates = c.gates.filter((g) => g.s >= c.fork.common)
  const shared = loop.gates.slice(-gates.length)
  assert.equal((loop.gates.length - c.gates.length) % 2, 0)
  for (const [i, g] of gates.entries()) {
    const a = c.world(g.x, g.s)
    const b = loop.world(shared[i].x, shared[i].s)
    assert.ok(Math.hypot(a.e - b.e, a.n - b.n) < 0.02, 'mismatched flag at ' + g.s)
  }
})

test('Caron multiplayer closes Cime for both players without changing the solo course', () => {
  for (const mode of ['race', 'freestyle', 'freeride']) {
    const solo = buildTour(data('caron'), mode, tour.caron)
    const host = new Heat(true, start(mode, solo))
    const guest = new Heat(false, start(mode, solo))
    for (const rider of [host.me, host.other, guest.me, guest.other]) {
      assert.ok(!rider.course.fork)
      assert.ok(rider.course.closedLoop)
      assert.equal(rider.course.finish, solo.finish)
    }
    // Aim under the right-hand panel, well past the solo decision line.
    for (let tick = 12; tick <= 4800 && guest.me.s < 370; tick += 12) {
      host.step(tick, () => ({ turn: follow(host.me) }))
      guest.step(tick, () => {
        const r = guest.me
        const right = r.s > 210 && r.s < 290 ? 9 : 0
        return { turn: follow({ ...r, x: r.x - right }) }
      })
      host.accept(guest.inputs())
      assert.ok(guest.sync(host.snapshot(true)))
    }
    assert.ok(guest.me.s >= 370)
    assert.equal(guest.me.course.finish, solo.finish)
    assert.equal(host.other.course.finish, solo.finish)
    assert.ok(solo.fork.loop.finish > solo.finish)
  }
})

test('Cime Caron crosses both resort snow fronts and descends into Saint-Martin-de-Belleville', () => {
  const c = buildTour(data('caron'), 'freeride', tour.caron)
  assert.equal(c.settings.finishName, 'Saint-Martin-de-Belleville')
  let previous = c.locate(122, 1875).s
  for (const [name, e, n, z] of [
    ['Val Thorens', 1270, 3660, 2240],
    ['Cairn', 650, 3585, 2145],
    ['Boulevard Cumin', -410, 4185, 1937],
    ['La Croisette', -1630, 6700, 1820],
    ['Le Bettex', -2310, 8170, 1650],
    ['Village', -4220, 12735, 1436],
  ]) {
    const { x, s } = c.locate(e, n)
    assert.ok(s > previous && s < c.finish, name + ' out of order')
    assert.ok(Math.abs(x - c.centre(s)) < 100, 'missed ' + name)
    assert.ok(Math.abs(c.height(c.centre(s), s) - z) < 35, name + ' elevation')
    previous = s
  }
  assert.ok(c.height(0, 0) - c.height(c.centre(c.finish), c.finish) > 1750)
  for (const name of ['Funitel Péclet', 'Cairn', 'Roc 1', 'Bettex', 'Saint Martin 1', 'Village'])
    assert.ok(c.lifts.some((l) => l.name === name), 'missing ' + name)
  assert.ok(c.hazards.every((h) => Math.abs(h.x - c.centre(h.s)) > 9))
  // Keep the park going across the low-gradient links between resorts.
  let last = 0
  for (const [s] of c.settings.park) {
    assert.ok(s > last && s - last < 500, 'gap in the park at ' + last)
    last = s
  }
  assert.ok(c.finish - last < 200)
})

test('Caron carries speed across the valley links without a tuck or snowmobile power', () => {
  const c = buildTour(data('caron'), 'freeride', tour.caron)
  const valley = c.locate(122, 1875).s
  for (const ride of ['board', 'skis', 'sled']) {
    const r = start('freeride', c, ride)
    while (!r.finished && r.time < 1200) {
      advance(r, { turn: follow(r) })
      if (r.s > valley) assert.ok(r.speed * 3.6 > 40, ride + ' lost glide at ' + r.s)
    }
    assert.ok(r.finished && !r.collisions, ride + ' stopped or hit a tower')
    for (let i = 0; i < 800; i++) coast(r)
    assert.ok(r.s < c.finish + c.terrain.runout && !r.air && !r.speed, ride + ' overran the village')
  }
})

test('Belleville residences and chalets leave the powder shoulders and braking area clear', () => {
  const c = buildTour(data('caron'), 'freeride', tour.caron)
  const { valThorens, menuires, brelin, chalets } = c.terrain.landmarks
  for (const district of [valThorens, menuires, brelin, chalets]) {
    assert.ok(district.length)
    for (const [e, n, w, d, , angle] of district) {
      const u = Math.cos(angle),
        v = Math.sin(angle)
      // Check the corners and the middle of long facades. Allow for balconies.
      for (const a of [-w / 2, 0, w / 2]) {
        for (const b of [-d / 2, 0, d / 2]) {
          const { s, x } = c.locate(e + a * u - b * v, n + a * v + b * u)
          if (s > c.finish + c.terrain.runout) continue
          const dx = x - c.centre(s)
          assert.ok(Math.abs(dx) > c.width(s, Math.sign(dx)) + 2, 'building beside ' + s)
        }
      }
    }
  }
})

test('Klein Matterhorn covers the full glacier and valley with a surveyed summit to the west', () => {
  const c = buildTour(data('zermatt'), 'freeride', tour.zermatt)
  const elevation = (s) => c.height(c.centre(s), s)
  assert.ok(c.finish > 13400 && c.finish < 13500)
  assert.ok(Math.abs(elevation(0) - 3806) < 4)
  assert.ok(Math.abs(elevation(c.finish) - 1623) < 5)
  assert.ok(Math.abs(c.ground(-5542, 4524) - 4478) < 8)
  assert.ok(c.width(1600) > 40 && c.width(8950) < 11)
  assert.equal(c.lifts.filter((l) => l.type === 't-bar').length, 3)
  for (const s of [9300, 10600, 13260]) {
    for (let i = s - 9; i < s + 9; i++)
      assert.ok(elevation(i + 1) <= elevation(i) + 0.08, 'summer cut at ' + i)
  }
})

test('Matterhorn rolls across Gandegg and carries speed past Theodulsee without a tuck', () => {
  const c = buildTour(data('zermatt'), 'freeride', tour.zermatt)
  const rolls = c.jumps.filter((j) => j.s >= 3300 && j.s <= 5300)
  assert.ok(rolls.length >= 8, 'missing glacier rolls')
  let last = 3300
  for (const { s } of rolls) {
    assert.ok(s - last < 350, 'flat stretch after ' + last)
    last = s
  }
  assert.ok(5300 - last < 350)

  // Adjacent crests present the faster drop on opposite sides.
  const sideHeight = (s, side) => c.height(c.centre(s) + side * c.width(s) * 0.6, s)
  const drop = (s, side) => sideHeight(s, side) - sideHeight(s + 34, side)
  assert.ok(drop(3525, -1) > drop(3525, 1) + 3)
  assert.ok(drop(3740, 1) > drop(3740, -1) + 3)

  const r = start('freeride', c, 'board')
  while (r.s < 6600 && r.time < 400) {
    advance(r, { turn: follow(r) })
    if (r.s > 3500 && r.s < 4750) assert.ok(r.speed * 3.6 > 65, 'lost glide at ' + r.s)
    if (r.s > 6250) assert.ok(r.speed * 3.6 > 55, 'stalled by the lake at ' + r.s)
  }
  assert.ok(r.s >= 6600)
})

test('Streif keeps the Mausefalle pitch, the narrow Brückenschuss and the finish jump', () => {
  const c = buildTour(data('streif'), 'freeride', tour.streif)
  const elevation = (s) => c.height(c.centre(s), s)
  assert.ok(Math.abs(elevation(0) - 1665) < 5)
  assert.ok(Math.abs(elevation(c.finish) - 805) < 3)
  assert.ok(elevation(154) - elevation(206) > 27)
  assert.ok(c.width(800) < 12 && c.width(2850) > 21)
  assert.ok(c.lifts.some((l) => l.name === 'Hahnenkammbahn'))
  function clear(speed, tuck) {
    const r = start('freeride', c, 'board')
    r.s = 3006
    r.speed = speed
    r.x = c.centre(r.s)
    r.y = c.height(r.x, r.s)
    r.vy = ((c.height(r.x, r.s + 0.5) - r.y) * speed) / 0.5
    let high = 0
    while (r.s < 3100 && r.time < 12) {
      advance(r, { turn: 0, tuck })
      high = Math.max(high, r.y - c.height(r.x, r.s))
    }
    assert.ok(r.s >= 3100)
    return high
  }
  const fast = clear(30, false)
  assert.ok(fast > 2 && fast < 4)
  assert.ok(clear(30, true) < 0.5)
  assert.ok(clear(15, false) < fast / 3)
})

test('Peak to Creek runs from Peak Express through the narrowing forest to the Creekside gondola', () => {
  const c = buildTour(data('whistler'), 'freeride', tour.whistler)
  assert.ok(c.finish > 5650 && c.finish < 5800)
  assert.ok(Math.abs(c.height(0, 0) - 2181) < 2)
  assert.ok(Math.abs(c.height(0, c.finish) - 654) < 2)
  assert.ok(c.width(1500) > 27 && c.width(2250) < 14)
  const opening = c.world(c.centre(2220), 2220)
  assert.ok(c.terrain.sample(opening.e, opening.n, true) < 0)
  let forest = 0
  for (let s = 2200; s < 4000; s += 10) {
    for (const k of [-1, 1]) {
      const { e, n } = c.world(c.centre(s) + k * (c.width(s) + 24), s)
      if (c.terrain.sample(e, n, true) > 0.3) forest++
    }
  }
  assert.ok(forest > 170, 'missing forest along the lower run')
  assert.ok(c.lifts.some((l) => l.name.startsWith('Creekside Gondola')))
  assert.ok(c.hazards.some((h) => h.s > c.finish - 100 && h.type === 'tower'))
})

test('Corbet’s leaves the cornice and landing clear between the tram and Tensleep Bowl', () => {
  const c = buildTour(data('corbet'), 'race', tour.corbet)
  const elevation = (s) => c.height(c.centre(s), s)
  assert.ok(c.lifts.some((l) => l.name === 'Aerial Tram' && l.type === 'cable_car'))
  assert.ok(Math.abs(elevation(0) - 3175) < 4)
  assert.ok(elevation(250) - elevation(310) > 36)
  assert.ok(c.width(253) < 6 && c.width(555) > 26)
  assert.ok(c.gates.every((g) => g.s < 235 || g.s > 345))
  assert.ok(c.gates.every((g) => Math.abs(g.x - c.centre(g.s)) + 4.43 <= c.width(g.s)))
  assert.ok(elevation(0) - elevation(c.finish) > 1220)
})

test('a short steering input over the opening ripples on Grand Hirafu changes the riding line', () => {
  const c = buildTour(data('hirafu'), 'freeride', tour.hirafu)
  for (const ride of ['board', 'skis', 'sled']) {
    const r = start('freeride', c, ride)
    while (r.s < 50 && r.time < 5) {
      advance(r, { turn: r.s > 21 && r.s < 25 ? 0.5 : 0 })
      assert.equal(r.air, 0, ride + ' lost contact at ' + r.s)
    }
    assert.ok(r.s >= 50)
    assert.ok(r.heading + c.yaw(r.s) - c.yaw(0) > 0.06, ride)
  }
})

test('Grand Hirafu frames Yōtei and leaves room at both Ace crossings', () => {
  const c = buildTour(data('hirafu'), 'freestyle', tour.hirafu)
  assert.ok(c.finish > 3790 && c.finish < 3900)
  assert.ok(c.height(0, 0) - c.height(c.centre(c.finish), c.finish) > 900)
  assert.ok(c.width(202) > 32 && c.width(2160) < 14 && c.width(3600) > 25)
  const { summit, sight } = c.terrain
  assert.ok(Math.hypot(...summit) < sight && Math.abs(c.ground(...summit) - 1898) < 10)
  const ace = c.lifts.find((l) => l.name === 'Ace Gondola')
  const { line } = spans(ace, c.ground)
  for (const seg of line)
    for (let f = 0; f <= 1; f += 0.04)
      for (const d of [-1, 1]) {
        const [e, h, z] = seg.point(f, d)
        const p = c.locate(e, -z)
        if (p.s > 1650 && p.s < 2060)
          assert.ok(h - c.ground(e, -z) > 14, 'too little space to jump under Ace')
      }
  const family = c.hazards.filter((h) => h.s > 3070)
  assert.ok(family.length > 3)
  assert.ok(family.every((h) => Math.abs(h.x - c.centre(h.s)) > 8))
})

test('Niseko lights the lower run and restores the headlamp on restart', () => {
  const c = buildTour(data('hirafu'), 'freeride', tour.hirafu)
  const lights = nightRun(c)
  const world = {
    lighting: { lamps: [[0, 1.6, 0]] },
    rendering: { lighting: { fixtures: { lights: [{}] } }, haze: {} },
  }
  lights.configure(world)
  const lamps = world.lighting.lamps
  assert.equal(lamps.length, world.rendering.lighting.fixtures.lights.length)
  const uniforms = {
    lamps: { value: lamps.map(() => new Vector3()) },
    fixtureDirection: { value: lamps.map(() => new Vector3()) },
    fixtureColor: { value: lamps.map(() => new Vector4()) },
  }
  lights.follow(uniforms, 0)
  const colours = uniforms.fixtureColor.value
  const headlamp = colours[0].x
  for (let s = 1550; s < c.finish; s += 15) {
    lights.follow(uniforms, s)
    assert.ok(colours[0].x < headlamp)
    const p = c.world(c.centre(s), s)
    assert.ok(
      uniforms.lamps.value.some((l, i) => i > 0 && colours[i].x > 0 && Math.hypot(p.e - l.x, p.n + l.z) < 55),
      'dark section at ' + s,
    )
  }
  lights.follow(uniforms, 0)
  assert.equal(colours[0].x, headlamp)
  assert.ok(colours.slice(1).every((v) => v.x === 0))
})

test('Homeward Bound drops off the ridge immediately and links turns through the lower face', () => {
  const c = buildTour(data('remarkables'), 'freeride', tour.remarkables)
  const z = (s) => c.height(c.centre(s), s)
  assert.ok(z(0) > 2140 && z(0) - z(240) > 120, 'slow start above The Highway')
  assert.ok(z(0) - z(c.finish) > 625)
  const changes = []
  for (let s = c.finish - 820; s <= c.finish - 140; s += 10) {
    const turn = c.yaw(s + 45) - c.yaw(s - 45)
    if (Math.abs(turn) > 0.48 && changes.at(-1) !== Math.sign(turn)) changes.push(Math.sign(turn))
  }
  assert.ok(changes.length >= 4, 'missing linked turns in the bowl')
})

test('Homeward Bound leaves room for a rider outside each gate panel', () => {
  const c = buildTour(data('remarkables'), 'race', tour.remarkables)
  for (const { x, s } of c.gates) {
    for (const side of [-1, 1]) {
      const flag = c.world(x + side * (gateRadius + 0.83), s)
      for (const h of c.hazards) {
        const rock = c.world(h.x, h.s)
        const gap = Math.hypot(flag.e - rock.e, flag.n - rock.n) - h.radius
        assert.ok(gap > 2, 'narrow exit at ' + s)
      }
    }
  }
})

test('both lines around the big rock in Homeward Bowl are rideable', () => {
  const c = buildTour(data('remarkables'), 'freeride', tour.remarkables)
  const index = c.hazards.findIndex((h) => h.type === 'rock' && h.s === 1545)
  const rock = c.hazards[index]
  for (const side of [-1, 0, 1]) {
    const r = start('freeride', c)
    r.s = rock.s - 0.1
    r.hazard = index
    r.x = rock.x + side * (rock.radius + 2)
    r.y = c.height(r.x, r.s)
    r.speed = 26
    advance(r, {})
    assert.ok(r.s > rock.s && !r.blocked)
    assert.equal(r.collisions, side === 0 ? 1 : 0)
  }
})

test('Homeward Bound traverses the ridge, opens into the bowl and stops before the drop past P4', () => {
  const c = buildTour(data('remarkables'), 'freeride', tour.remarkables)
  assert.ok(c.lifts.some((l) => l.name === 'Shadow Basin Express'))
  assert.ok(c.width(648) < 9 && c.width(1600) > 36)
  assert.ok(c.yaw(970) - c.yaw(1220) > 1.8)
  const [e, n] = c.terrain.landmarks.shuttle
  assert.ok(Math.abs(c.ground(e, n) - 1480) < 2)
  for (const ride of ['board', 'skis', 'sled']) {
    for (const side of [-0.8, 0, 0.8]) {
      const r = start('freeride', c, ride)
      // Cross early in the final physics step on the steep approach.
      r.s = c.finish - 0.018
      r.x = c.centre(r.s) + side * c.width(r.s)
      r.y = c.height(r.x, r.s)
      r.speed = c.limit + (ride === 'sled' ? 4 : 0)
      r.vy = ((c.height(r.x, r.s + 0.5) - r.y) * r.speed) / 0.5
      advance(r, {})
      assert.ok(r.finished)
      assert.ok(r.vy < -10, 'lost the downhill velocity crossing the line')
      for (let i = 0; i < 800; i++) coast(r)
      assert.ok(r.y > 1478 && r.speed === 0 && !r.air, ride + ' overran P4 at ' + r.s + ' / ' + r.y)
    }
  }
})

test('a straight line over the east ridge cuts the inside of Corbet’s and rejoins before the drop', () => {
  const c = buildTour(data('corbet'), 'freeride', tour.corbet)
  for (const ride of ['board', 'skis', 'sled']) {
    const r = start('freeride', c, ride)
    let cut = 0,
      distance = 0
    while (r.s < 205 && r.time < 25) {
      advance(r, { turn: 0 })
      distance += r.speed * dt
      cut = Math.max(cut, r.x - c.centre(r.s) - c.width(r.s))
      assert.equal(r.blocked, 0, ride + ' hit an invisible wall at ' + r.s)
      assert.ok(Math.abs(r.heading + c.yaw(r.s) - c.yaw(0)) < 1e-6)
    }
    assert.ok(cut > 6 && distance < 201, ride + ' took the long way')
    assert.ok(r.s >= 205 && Math.abs(r.x - c.centre(r.s)) < 4)
    assert.equal(r.collisions, 0)
  }
})

test('inside lines open into powder and follow the surveyed snow', () => {
  for (const settings of Object.values(tour)) {
    const grid = data(settings.id)
    const c = buildTour(grid, 'race', settings)
    assert.ok(settings.cuts?.length, settings.id)
    for (const [from, apex, end, extra] of settings.cuts) {
      const side = Math.sign(extra)
      assert.ok(c.width(apex, side) > c.width(apex) + 2, settings.id + ' ' + apex)
      for (let s = from; s < end; s += 2) {
        const w = c.width(s, side)
        if (w <= c.width(s) + 0.1) continue
        const x = c.centre(s) + side * w
        const p = c.world(x, s),
          q = c.world(x, s + 0.2)
        assert.ok(
          (q.e - p.e) * Math.sin(p.bearing) + (q.n - p.n) * Math.cos(p.bearing) > 0.04,
          settings.id + ' fold ' + s,
        )
        assert.ok(c.terrain.sample(p.e, p.n, true) <= 0, settings.id + ' trees ' + s)
        assert.ok(c.depth(x, s) > c.depth(c.centre(s), s))
        assert.equal(c.height(x, s), grid.sample(p.e, p.n))
      }
    }
  }
})

test('open snow on either side of every World Tour run stays rideable between the turns', () => {
  for (const settings of Object.values(tour)) {
    const c = buildTour(data(settings.id), 'freeride', settings)
    for (const side of [-1, 1]) {
      let extra = 0
      for (let s = 40; s < c.finish - 40; s += 4) {
        const w = c.width(s, side)
        if (w >= c.width(s) + 3) extra += 4
        if (w <= c.width(s) + 0.05) continue
        const x = c.centre(s) + side * w
        const p = c.world(x, s),
          q = c.world(x, s + 0.1)
        assert.ok(
          (q.e - p.e) * Math.sin(p.bearing) + (q.n - p.n) * Math.cos(p.bearing) > 0.015,
          settings.id + ' fold ' + s,
        )
        assert.ok(c.terrain.sample(p.e, p.n, true) < 0.12, settings.id + ' trees ' + s)
      }
      assert.ok(extra > c.finish * 0.66, settings.id + ' ' + side + ' ' + extra)
      assert.equal(c.width(c.finish, side), c.width(c.finish))
    }
  }
})

test('a direct cut across the open bank from Horn’s Hole to Cirque Gully preserves speed and heading', () => {
  const c = buildTour(data('corbet'), 'freeride', tour.corbet)
  for (const [from, to] of [
    [1090, 1190],
    [1070, 1210],
    [1070, 1230],
  ]) {
    const a = c.world(c.centre(from), from)
    const b = c.world(c.centre(to), to)
    const bearing = Math.atan2(b.e - a.e, b.n - a.n)
    for (const ride of ['board', 'skis', 'sled']) {
      const r = start('freeride', c, ride)
      r.s = from
      r.x = c.centre(from)
      r.speed = 31
      r.board = r.heading = bearing - a.bearing
      r.y = c.ground(a.e, a.n)
      r.vy = r.speed * (c.ground(a.e + Math.sin(bearing), a.n + Math.cos(bearing)) - r.y)
      let farthest = 0,
        travelled = 0
      while (r.s < to && r.time < 20) {
        advance(r, {})
        assert.equal(r.blocked, 0, ride + ' blocked on open snow at ' + r.s)
        assert.ok(Math.abs(r.heading + c.yaw(r.s) - bearing) < 1e-6)
        const p = c.world(r.x, r.s)
        const across = (p.e - a.e) * Math.cos(bearing) - (p.n - a.n) * Math.sin(bearing)
        assert.ok(Math.abs(across) < 0.12, ride + ' deflected ' + across)
        farthest = Math.max(farthest, c.centre(r.s) - r.x)
        travelled += dt * r.speed
      }
      assert.ok(r.s >= to && Math.abs(r.x - c.centre(r.s)) < 0.6)
      assert.ok(farthest > 25)
      assert.ok(Math.abs(travelled - Math.hypot(b.e - a.e, b.n - a.n)) < 1)
      assert.ok(r.speed * 3.6 > 65, ride + ' lost momentum across open snow at ' + to)
      assert.equal(r.collisions, 0)
    }
  }
})

test('landing across the couloir bank cannot fire the rider off a rock at cliff speed', () => {
  const c = buildTour(data('corbet'), 'freeride', tour.corbet)
  const r = start('freeride', c)
  r.s = 288.38
  r.x = c.centre(r.s) + 9.83
  r.heading = r.board = 0.742
  r.speed = 20.7
  r.y = c.height(r.x, r.s) + 0.64
  r.air = 1.17
  r.vy = -21.27
  for (let i = 0; i < 180; i++) {
    advance(r, { turn: -1 })
    if (r.air) assert.ok(r.vy < 10, 'launched at ' + r.vy)
  }
})

test('open shortcuts across the World Tour fit a continuous line on the elevation grid', () => {
  const lines = {
    alphand: [
      [120, 340],
      [2970, 3190],
    ],
    caron: [
      [20, 240],
      [1080, 1300],
    ],
    zermatt: [
      [8750, 8970],
      [8900, 9090],
      [10100, 10170],
    ],
    streif: [
      [580, 710],
      [1480, 1700],
    ],
    whistler: [[5280, 5470]],
    corbet: [[1070, 1230]],
    hirafu: [[2940, 3160]],
    remarkables: [
      [910, 1100],
      [1190, 1410],
      [1280, 1500],
      [1520, 1720],
    ],
  }
  for (const [id, cuts] of Object.entries(lines)) {
    const c = buildTour(data(id), 'freeride', tour[id])
    for (const [a, b] of cuts) {
      const p = c.world(c.centre(a), a)
      const q = c.world(c.centre(b), b)
      let s = a,
        x = c.centre(a)
      for (let i = 1; i <= 400; i++) {
        const e = p.e + ((q.e - p.e) * i) / 400,
          n = p.n + ((q.n - p.n) * i) / 400
        const next = c.project(e, n, s, x)
        assert.ok(next.s >= s && next.s - s < 4, id + ' discontinuity at ' + s)
        s = next.s
        x = next.x
        const offset = x - c.centre(s)
        assert.ok(Math.abs(offset) <= c.width(s, Math.sign(offset)), id + ' blocked at ' + s)
        const spot = c.world(x, s)
        assert.ok(Math.hypot(e - spot.e, n - spot.n) < 0.001, id + ' drift at ' + s)
      }
    }
  }
})
