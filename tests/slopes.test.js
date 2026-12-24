import test from 'node:test'
import assert from 'node:assert/strict'
import { follow } from './driving.js'
import { canyonWall } from '../src/canyon.js'
import { start, advance, coast, dt, clamp, canPop, score, slopes, gateRadius } from '../src/run.js'

// Reference lines for the splits. Each pair is a landmark and how many
// metres left or right to aim on approach. Only steering inputs move the rider.
const lines = {
  freeride: {
    cape: [
      [857, 5],
      [1458, 7],
      [1648, -5],
      [1780, 5],
    ],
    birch: [
      [128, 5],
      [333, -5],
      [417, 8],
      [493, -5],
      [696, 5],
      [793, 5],
      [1192, -7],
      [1375, 5],
      [1543, -9],
    ],
    gorge: [
      [211, -5],
      [295, -5],
      [570, -5],
      [640, -3],
      [774, 5],
      [853, 3],
      [1168, -5],
      [1407, 7],
      [1814, -5],
    ],
    bell: [
      [155, 5],
      [242, -5],
      [308, -5],
      [373, -5],
      [598, -5],
      [659, -3],
      [901, -5],
      [995, -5],
      [1286, -5],
      [1500, -5],
      [1567, -5],
      [1640, -5],
    ],
  },
  race: {
    cape: [
      [433, 5],
      [482, -6],
      [586, 3],
      [611, -1],
      [715, 1],
      [764, 2],
      [1177, 6],
      [1522, -5],
      [1630, 4],
      [1780, 4],
      [2210, -4],
    ],
    birch: [
      [139, 5],
      [417, 6],
      [564, -4],
      [587, -2],
      [681, 5],
      [788, -5],
      [1409, 6],
      [1532, 3],
      [1536, -3],
    ],
    gorge: [
      [681, 3],
      [1128, 3],
      [1297, 4],
      [1695, -4],
    ],
    bell: [
      [1334, 2],
      [1474, 3],
      [1500, 5],
    ],
  },
  freestyle: {
    birch: [[953, -4]],
  },
}
function steer(r, target) {
  const approach = r.mode === 'race' ? 51 : 34
  const choice = lines[r.mode][r.course.id]?.find(([s]) => s - r.s < approach && s - r.s > -3)
  const aim = target + (choice?.[1] ?? 0)
  if (r.blocked) return -r.blocked
  const race = r.mode === 'race'
  const gain = race ? 0.19 : r.course.park ? 0.15 : 0.22
  const miss = aim - r.x - r.heading * r.speed * (race ? 0.76 : 0.82)
  return clamp(gain * miss - (r.course.park ? 0.28 * r.turn : 0), -1, 1)
}

test('each descent has its own distance, line and records', () => {
  const starts = Object.keys(slopes).map((id) => start('freeride', id))
  assert.equal(starts.length, 5)
  for (const key of ['finish', 'centre', 'height', 'id']) {
    assert.equal(new Set(starts.map((r) => r.course[key])).size, 5)
  }
})

for (const id of ['cape', 'birch', 'gorge', 'bell']) {
  test(id + ' has a continuous line, playable takeoffs and a runout in every mode', () => {
    for (const mode of ['freeride', 'freestyle', 'race']) {
      const r = start(mode, id)
      const { finish, centre, width, height, jumps, gates, hazards } = r.course
      for (const g of gates) assert.ok(Math.abs(g.x - centre(g.s)) + gateRadius <= width(g.s))
      for (const h of hazards)
        assert.ok(Math.abs(h.x - centre(h.s)) + h.radius < width(h.s), JSON.stringify(h))
      for (const j of jumps) {
        assert.ok(canPop({ ...r, x: j.x, s: j.s - 2 }))
        assert.ok(height(j.x, j.s) - height(j.x, j.s + 3) > 1)
      }
      let flight = 0
      while (!r.finished && r.time < 135) {
        const gate = gates[r.next]
        const target = gate ? gate.x : centre(r.s + 12)
        advance(r, { turn: steer(r, target) })
        assert.ok(Math.abs(r.x - centre(r.s)) <= width(r.s, Math.sign(r.x - centre(r.s))) + 1e-6)
        assert.ok(r.y >= height(r.x, r.s) - 1e-6)
        flight = Math.max(flight, r.air)
      }
      assert.equal(r.s, finish)
      const widths = Array.from({ length: finish }, (_, s) => width(s))
      assert.ok(Math.max(...widths) > 2 * Math.min(...widths))
      if (mode === 'race') {
        assert.ok(gates.length >= 25)
        assert.equal(r.collisions, 0)
        assert.equal(r.hits, gates.length)
      }
      if (mode === 'freestyle') assert.ok(flight > 1)
      if (mode === 'freeride') {
        assert.equal(r.collisions, 0)
        assert.ok(r.time > 70)
        const straight = start(mode, id)
        while (!straight.finished && straight.speed && straight.time < 145) advance(straight, { tuck: true })
        if (straight.finished) {
          assert.equal(straight.x, 0)
          assert.ok(straight.collisions > 0)
        } else {
          assert.ok(straight.blocked)
          assert.equal(straight.speed, 0)
        }
      }
      const result = score(r)
      for (let i = 0; i < 600; i++) coast(r)
      assert.equal(score(r), result)
      assert.equal(r.speed, 0)
      assert.equal(r.air, 0)
    }
  })
}

test('Black Cape lets a tucked rider skim two rollers and launch from the third', () => {
  const r = start('freeride', 'cape')
  const peaks = []
  let peak = 0
  while (r.s < 260) {
    const takeoff = r.s >= 184 && r.s < 187 && canPop(r)
    const airborne = r.air > 0
    const turn = clamp((r.course.centre(r.s + 12) - r.x - r.heading * r.speed * 0.62) * 0.19, -1, 1)
    advance(r, { turn, tuck: r.s < 184, jump: takeoff })
    peak = Math.max(peak, r.y - r.course.height(r.x, r.s))
    if (airborne && !r.air) {
      peaks.push(peak)
      peak = 0
    }
  }
  assert.equal(peaks.length, 3)
  assert.ok(peaks[0] < 1.2 && peaks[1] < 1.2 && peaks[2] > 5)
})

test('the forest opens onto slippery ice, while the gorge has alternating high banks', () => {
  const { icy, depth, centre } = slopes.birch.modes.freeride
  assert.ok(depth(centre(360), 360) > 0.7)
  assert.ok(!icy(centre(600), 600) && icy(centre(1680), 1680))
  const gorge = slopes.gorge.modes.freeride
  const difference = (s) => gorge.height(gorge.centre(s) + 10, s) - gorge.height(gorge.centre(s) - 10, s)
  assert.ok(difference(175) > 2 && difference(245) < -2)
})

test('all four new parks have a line for combining tricks without collisions', () => {
  for (const id of ['cape', 'birch', 'gorge', 'bell']) {
    const r = start('freestyle', id)
    while (!r.finished && r.time < 135) {
      const lip = r.course.jumps.find((j) => j.s > r.s)
      const remaining = lip ? lip.s - r.s : Infinity
      const aim = remaining < 46 ? lip.x : r.course.centre(r.s + 12)
      const jump = remaining < 3 && canPop(r)
      advance(r, {
        turn: steer(r, aim),
        jump,
        tuck: remaining < 14 && !jump,
        spin: r.air && r.spin < 0.96 ? 1 : 0,
        grab: r.air > 0.3 && r.air < 0.68,
      })
    }
    assert.ok(r.finished)
    assert.equal(r.collisions, 0, id)
    assert.ok(r.landings >= 12 && r.points > 7000, id)
    assert.match(r.bestTrick.name, /360 \+ Grab/)
  }
})

test('the canyon walls join at each seam and stay outside the playable snow', () => {
  const c = slopes.gorge.modes.freeride
  for (const side of [-1, 1]) {
    let previous
    for (let base = 0; base < c.finish; base += 20) {
      const first = [],
        last = []
      let index = 0
      canyonWall(c, base, side, {
        ground: c.height,
        vertex(x, y, z) {
          const s = -z
          assert.ok(side * (x - c.centre(s)) >= c.width(s, side) + 0.7)
          if (s === base) first.push([x, y])
          if (s === base + 20) last.push([x, y])
          return index++
        },
        quad() {},
      })
      assert.ok(first.length && last.length)
      if (previous) assert.deepEqual(first, previous)
      previous = last
    }
  }
})

for (const ride of ['skis', 'sled']) {
  test(ride + ' has enough room to finish and stop on every original slope', () => {
    for (const id of Object.keys(slopes))
      for (const mode of ['race', 'freeride', 'freestyle']) {
        const r = start(mode, id, ride)
        assert.equal(r.ride, ride)
        while (!r.finished && r.time < 200) advance(r, { tuck: true, turn: follow(r) })
        assert.ok(r.finished, id + ' ' + mode)
        for (let i = 0; i < 720; i++) coast(r)
        assert.equal(r.speed, 0)
        assert.equal(r.air, 0)
      }
  })
}

test('original terrain lets every ride leave the trail and bank back onto it', () => {
  for (const id of Object.keys(slopes)) {
    for (const ride of ['board', 'skis', 'sled']) {
      for (const side of [-1, 1]) {
        const r = start('freeride', id, ride)
        const c = r.course
        const s = 85
        const reach = c.width(s, side)
        assert.ok(reach >= c.width(s) + 3, id)
        Object.assign(r, {
          s,
          x: c.centre(s) + side * (c.width(s) + 1.5),
          heading: -side * 0.68,
          board: -side * 0.68,
          speed: 15,
          air: 0,
        })
        r.y = c.height(r.x, r.s)
        r.vy =
          (c.height(r.x + Math.sin(r.heading) * 0.1, r.s + Math.cos(r.heading) * 0.1) - r.y) * r.speed * 10
        for (let i = 0; i < 0.5 / dt; i++) advance(r, {})
        assert.equal(r.blocked, 0, id)
        assert.ok(side * (r.x - c.centre(r.s)) < c.width(r.s), id + ' failed to rejoin')
      }
    }
  }
})
