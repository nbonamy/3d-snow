import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, start, ridingYaw, canTrick, dt } from '../src/run.js'
import { courseFor, destinations, collectionFor } from '../src/tour/index.js'
import { railX, railTop } from '@nbonamy/3d-engine-snow/rails.js'
import { Heat, validSetup } from '../src/duel.js'
import { recorder, validTrail } from '../src/arcade.js'
import { ghostPose } from '../src/ghost.js'
import { routePreview } from '../src/route-map.js'

const setup = { ride: 'board', run: 'freestyle', weather: 'sunny', night: false }
test('both park lines accept only Freestyle on skis and snowboards, including in rooms', async () => {
  for (const slope of ['park', 'bigair']) {
    assert.equal(collectionFor(slope), 'park')
    const course = await courseFor(slope, 'freestyle')
    assert.equal(destinations[slope].finish, course.finish)
    for (const ride of ['skis', 'board', 'sled'])
      for (const run of ['freeride', 'race', 'freestyle']) {
        const allowed = run === 'freestyle' && ride !== 'sled'
        assert.equal(validSetup({ ...setup, slope, run, ride }), allowed)
        if (allowed) assert.equal(start(run, slope, ride).course, course)
        else assert.throws(() => start(run, course, ride))
      }
    await assert.rejects(courseFor(slope, 'race'))
  }
})

function until(r, done, input = {}) {
  const deadline = r.time + 150
  while (!done(r)) {
    assert.ok(!r.finished && r.time < deadline, r.course.id + ' missed target at ' + r.s + ' m')
    advance(r, typeof input === 'function' ? input(r) : input)
  }
}

for (const ride of ['board', 'skis']) {
  test(ride + ' gets a clear run-in on both lines and still reaches the features at speed', () => {
    for (const id of ['park', 'bigair']) {
      for (const tuck of [false, true]) {
        const r = start('freestyle', id, ride)
        const rail = r.course.rails[0]
        const first = rail?.s ?? r.course.stadium.s
        until(
          r,
          (r) => r.s >= first,
          (r) => {
            assert.equal(r.rail, 0)
            assert.equal(r.air, 0)
            return { tuck }
          },
        )
        assert.ok(r.time >= (rail ? 4.7 : 5.8), id + ' reached in ' + r.time + ' s')
        if (!tuck) assert.ok(Math.abs(r.speed * 3.6 - (rail ? 66.5 : 85)) < 2)
      }
    }
  })
  test(ride + ' can still choose either outside feature after looking ahead for several seconds', () => {
    for (const side of [-1, 1]) {
      const r = start('freestyle', 'park', ride)
      until(r, (r) => r.time >= 3.9)
      const ticks = ride === 'board' ? (side > 0 ? 92 : 87) : side > 0 ? 95 : 91
      for (let i = 0; i < ticks * 2; i++) advance(r, { turn: i < ticks ? side : -side })
      if (side > 0) {
        until(r, (r) => r.s >= r.course.rails[1].s)
        assert.equal(r.rail, 2)
      } else {
        until(r, (r) => r.s >= r.course.jumps[0].s + 0.5)
        assert.ok(Math.abs(r.x + 10) < 1 && r.air > 0)
      }
      assert.equal(r.collisions, 0)
    }
  })
  test(ride + ' has a continuous centre line clear of the sides of crossing rails', () => {
    const r = start('freestyle', 'park', ride)
    const features = new Set()
    until(
      r,
      (r) => r.finished,
      (r) => {
        assert.equal(r.collisions, 0, 'clipped at ' + r.s + ' m')
        if (r.rail) features.add(r.course.rails[r.rail - 1].kind)
        return { grab: !!r.rail, spin: canTrick(r) && r.spin < 0.98 ? 1 : 0 }
      },
    )
    assert.deepEqual([...features], ['box', 'rainbow', 'kink'])
    assert.equal(r.landings, 9)
  })
  test(ride + ' has a wide Big Air lip and a clear landing before the finish', () => {
    for (const x of [-6, 0, 6]) {
      const r = start('freestyle', 'bigair', ride)
      const { course } = r
      assert.equal(course.jumps.length, 1)
      r.x = x
      r.y = course.height(x, 0)
      until(r, (r) => r.air)
      assert.ok(Math.abs(r.s - course.stadium.s) < 1, 'missed lip at x=' + x)
      let trickTime = 0
      while (r.air && !r.finished) {
        if (canTrick(r)) trickTime += dt
        advance(r, {})
      }
      assert.ok(trickTime > 2, 'short trick window at x=' + x)
      assert.ok(course.finish - r.s >= 60, 'short landing zone at x=' + x)
      until(r, (r) => r.finished, (r) => {
        assert.equal(r.air, 0, 'extra launch at ' + r.s)
        return {}
      })
    }
  })
}

test('replays keep the rider on top of a rail and preserve the slide angle', () => {
  const r = start('freestyle', 'park')
  const capture = recorder()
  let at
  while (!r.finished) {
    advance(r, { grab: !!r.rail })
    capture(r)
    if (!at && r.railMeters > 10) at = r.time
  }
  const ghost = capture(r)
  assert.ok(validTrail(ghost, r.course))
  const copy = ghostPose(ghost.frames, r.course, at)
  assert.equal(copy.rail, 1)
  assert.ok(Math.abs(ridingYaw(copy)) > 1)
  assert.ok(Math.abs(copy.y - railTop(r.course.rails[0], copy.s)) < 0.04)
})

test('both multiplayer lanes offer the same jumps until a player steers off their line', () => {
  const { me, other } = new Heat(true, start('freestyle', 'park'))
  for (const r of [me, other]) {
    until(
      r,
      (r) => r.finished,
      (r) => ({ grab: !!r.rail, spin: canTrick(r) && r.spin < 0.98 ? 1 : 0 }),
    )
    assert.equal(r.collisions, 0)
  }
  assert.equal(me.landings, other.landings)
  assert.equal(me.points, other.points)
  assert.equal(me.time, other.time)
})

test('two riders share the wide opening box and can resume mid-slide from a checkpoint', () => {
  const create = () => start('freestyle', 'park', 'skis')
  const host = new Heat(true, create()),
    guest = new Heat(false, create())
  const held = () => ({ grab: true })
  let grinding = false
  for (let i = 1; i < 160; i++) {
    host.step(i * 6, held)
    guest.step(i * 6, held)
    host.accept(guest.inputs())
    const packet = JSON.parse(JSON.stringify(host.snapshot(true)))
    assert.equal(guest.sync(packet), true)
    assert.deepEqual(guest.me, host.other)
    if (host.me.rail && guest.me.rail && host.me.slide > 0.8) {
      grinding = true
      assert.ok(guest.me.x - host.me.x > 1.65)
    }
  }
  assert.ok(grinding)
  assert.ok(guest.me.points > 0)
  assert.equal(host.me.points, guest.me.points)
})

for (const ride of ['board', 'skis']) {
  test(ride + ' can enter and ride every rail, including transfers, from the snow', () => {
    const { course } = start('freestyle', 'park', ride)
    for (const [i, rail] of course.rails.entries()) {
      const r = start('freestyle', course, ride)
      const s = rail.s - 12
      const x = railX(rail, s)
      const yaw = Math.atan(rail.slope)
      Object.assign(r, { x, s, y: course.height(x, s), heading: yaw, board: yaw, speed: 20 })
      until(r, (r) => r.s >= rail.s)
      assert.equal(r.rail, i + 1, 'missed ' + rail.kind + ' at ' + rail.s)
      while (r.rail) {
        assert.ok(r.y >= course.height(r.x, r.s), rail.s + ' buried at ' + r.s)
        advance(r, { grab: true })
      }
      assert.equal(r.s, rail.end)
      until(r, (r) => !r.air)
      assert.equal(r.collisions, 0, 'obstructed runout at ' + rail.s)
    }
  })

  test(ride + ' has enough air for a clean 360 on every Slopestyle kicker', () => {
    const { course } = start('freestyle', 'park', ride)
    for (const j of course.jumps) {
      const r = start('freestyle', course, ride)
      const s = j.s - j.length - 7
      Object.assign(r, { x: j.x, s, y: course.height(j.x, s), speed: 21 })
      until(
        r,
        (r) => r.landings || r.s > j.s + 68,
        (r) => ({ spin: canTrick(r) && r.spin < 0.98 ? 1 : 0 }),
      )
      assert.equal(r.award?.name, '360', 'jump at ' + j.s)
    }
  })
}

test('the park preview shows the chosen lane relative to the next jumps and rails', () => {
  const r = start('freestyle', 'park')
  const { arrow, rails, jumps } = routePreview(r)
  assert.equal(rails[0].a.x, arrow.x)
  assert.ok(jumps[0].x < arrow.x && rails[1].a.x > arrow.x)
  assert.equal(routePreview({ ...r, x: -10 }).arrow.x, jumps[0].x)
  assert.ok(rails[0].b.y < rails[0].a.y && rails[0].a.y < arrow.y)
  const big = start('freestyle', 'bigair')
  assert.equal(routePreview(big).jumps.length, 1)
  assert.equal(routePreview({ ...big, s: big.course.finish - 28 }).jumps.length, 0)
})
