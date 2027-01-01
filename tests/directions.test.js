import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { buildTour, decode } from '../src/tour/course.js'
import { tour } from '../src/tour/index.js'
import { slopes } from '../src/courses.js'
import { directions } from '../src/directions.js'

function terrain(id) {
  const data = decode(gunzipSync(readFileSync(new URL('../src/tour/data/' + id + '.bin', import.meta.url))))
  return buildTour(data, 'freeride', tour[id])
}

test('summit pennants mark the exposed bends before the glaciers', () => {
  for (const [id, bends] of [
    ['everest', [[570, -1], [940, 1]]],
    ['montblanc', [[52, -1], [184, 1]]],
  ]) {
    const turns = directions(terrain(id))
    for (const [at, dir] of bends)
      assert.ok(turns.some((t) => Math.abs(t.s - at) < 40 && t.dir === dir), id + ' bend at ' + at)
  }
})

test('the ridge points right then left before the blind entry to Corbet’s', () => {
  const c = terrain('corbet')
  const turns = directions(c)
  assert.ok(turns.some((t) => t.s > 135 && t.s < 181 && t.dir === 1))
  const left = turns.find((t) => t.dir === -1)
  assert.ok(left.s >= 240 && left.s <= 248, 'turn at the crossed entry poles, not on the ridge')
  assert.ok(left.x - left.width / 2 > c.centre(left.s) + c.width(left.s))
  function visible(s) {
    const p = c.world(c.centre(s), s)
    const eye = c.ground(p.e, p.n) + 2.35
    for (let i = 1; i < 100; i++) {
      const t = i / 100
      const snow = c.ground(p.e + t * (left.e - p.e), p.n + t * (left.n - p.n))
      if (snow > eye + t * (left.y + left.h + 1.3 - eye)) return false
    }
    return true
  }
  for (const s of [120, 152, 168]) assert.ok(!visible(s), 'opposite arrows visible at ' + s)
  assert.ok(visible(195), 'missing cue after the right turn')
  assert.ok(!turns.some((t) => t.s >= 250 && t.s < 420), 'keep the couloir clear')
})

test('hairpins, linked turns and course changes are signposted on both types of terrain', () => {
  for (const id of [...Object.keys(slopes), ...Object.keys(tour)]) {
    const c = tour[id] ? terrain(id) : slopes[id].modes.freeride
    const turns = directions(c)
    assert.ok(turns.length >= 2, id)
    for (const [i, t] of turns.entries()) {
      if (i > 0) assert.ok(t.s - turns[i - 1].s >= 32, id + ' overlapping signs ' + t.s)
      assert.ok(t.dir * (t.x - c.centre(t.s)) < 0, 'wrong side ' + id + ' ' + t.s)
      assert.ok(Number.isFinite(t.yaw))
      assert.ok(t.posts.every((post) => t.h - post.base > 3.6))
      assert.ok(t.width > 4)
      const s = Math.max(0, t.s - 49)
      const eye = c.world?.(c.centre(s), s) ?? { e: c.centre(s), n: s }
      const facing = (eye.e - t.e) * Math.sin(t.yaw) + (t.n - eye.n) * Math.cos(t.yaw)
      assert.ok(facing > 15, id + ' sign facing away ' + t.s)
    }
    if (id === 'zermatt') {
      for (const [at, dir] of [
        [10112, 1],
        [10336, -1],
        [12316, 1],
        [12392, -1],
      ])
        assert.ok(
          turns.some((t) => t.s >= at - 42 && t.s <= at + 5 && t.dir === dir),
          'missing turn ' + at,
        )
    }
  }
})
