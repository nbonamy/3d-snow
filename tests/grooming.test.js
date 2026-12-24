import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { grooming } from '@nbonamy/3d-engine-snow/grooming.js'
import { gateRadius } from '../src/courses.js'
import { buildTour, decode } from '../src/tour/course.js'
import { tour } from '../src/tour/index.js'

function mountain(id, mode = 'freeride') {
  const raw = readFileSync(new URL('../src/tour/data/' + id + '.bin', import.meta.url))
  return buildTour(decode(gunzipSync(raw)), mode, tour[id])
}

test('the two Caron runs share groomed snow through the split and the merge', () => {
  const c = mountain('caron')
  const { split, merge, loop } = c.fork
  const piste = grooming(c, 'sunny')
  let overlap = false
  for (const route of [c, loop]) {
    const join = merge + route.finish - c.finish
    for (let s = split - 16; s <= join + 100; s += 0.5) {
      const x = route.centre(s)
      assert.ok(piste.contains(x, s, route), 'missing corduroy on ' + route.finish + ' at ' + s)
      if (s > split && s < split + 80 && piste.contains(x + route.width(s) + 2, s, route)) overlap = true
    }
  }
  assert.ok(overlap, 'the second piste should overlap the first shoulder')
})

test('Homeward Bound keeps powder on the ridge and in the bowl, with corduroy on The Highway', () => {
  const c = mountain('remarkables')
  const snow = grooming(c, 'sunny')
  for (const [s, groomed] of [[85, false], [670, true], [c.finish - 420, false], [c.finish, true]]) {
    assert.equal(snow.contains(c.centre(s), s), groomed, 'surface at ' + s)
  }
})

test('World Tour gates span the intended surface from pole to pole on both Caron lines and every other descent', () => {
  for (const id of Object.keys(tour)) {
    const course = mountain(id, 'race')
    const snow = grooming(course, 'sunny')
    for (const route of course.fork ? [course, course.fork.loop] : [course]) {
      // The other trail can cover a shoulder at the Caron junctions.
      const single = course.fork ? grooming({ ...route, fork: null }, 'sunny') : snow
      for (const { x, s } of route.gates) {
        const label = id + ' gate at ' + s + ' m'
        // Homeward Bound deliberately sets most gates in powder.
        const prepared = route.settings.groomedRuns?.some(([a, b]) => s >= a && s < b) ?? true
        for (const offset of [-gateRadius, 0, gateRadius]) {
          assert.equal(snow.contains(x + offset, s, route), prepared, label)
        }
        for (const side of [-1, 1]) {
          const shoulder = route.centre(s) + side * (route.width(s) + 2)
          assert.ok(!single.contains(shoulder, s), label + ' has a groomed shoulder')
        }
      }
    }
  }
})
