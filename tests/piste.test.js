import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { slopes } from '../src/courses.js'
import { buildTour, decode } from '../src/tour/course.js'
import { tour } from '../src/tour/index.js'
import { pisteAt, pisteLabel, expeditionReading } from '../src/tour/piste.js'

const route = (id) => ({ settings: tour[id] })
const label = (course, s) => pisteLabel(course.settings, pisteAt(course, s))

test('summit readout uses rider altitude and the snow pitch across the face, independent of heading', () => {
  const course = {
    settings: { expedition: true },
    world: (x, s) => ({ e: -s, n: x }),
    ground: (e, n) => 8800 + 0.6 * e - 0.8 * n,
  }
  const rider = { course, x: 2, s: 7, y: 8794.7 }
  assert.equal(expeditionReading(rider), '8,795 m · 45°')
  assert.equal(expeditionReading({ ...rider, heading: 1, air: 1, y: 8801 }), '8,801 m · 45°')
  assert.equal(expeditionReading({ course: route('caron') }), '')
  assert.equal(expeditionReading({ course: slopes.ambre.modes.freeride }), '')
})

test('only real mountains identify a piste, including the first and final metres', () => {
  for (const { modes } of Object.values(slopes)) assert.equal(pisteAt(modes.freeride, 200), undefined)
  for (const [id, settings] of Object.entries(tour)) {
    for (const s of [0, ...settings.signs.map(([s]) => s), settings.finish]) {
      const { name, colour } = label(route(id), s)
      assert.ok(name, id + ' at ' + s)
      assert.ok(['blue', 'green', 'red', 'black'].includes(colour))
    }
  }
})

test('the current run changes at the junction, ignoring signs for lifts and buildings', () => {
  const c = route('alphand')
  assert.equal(label(c, 0).name, 'Eftanis')
  assert.equal(label(c, 287.9).colour, 'blue')
  assert.equal(label(c, 288).colour, 'red')
  assert.equal(label(c, 1050).name, 'Pylônes')
  assert.equal(label(c, 2420).name, 'Luc Alphand')
  assert.equal(label(route('whistler'), 5500).name, 'Lower Peak to Creek')
  assert.equal(label(route('remarkables'), 0).name, 'Summit Ridge')
  assert.equal(label(route('remarkables'), 650).name, 'The Highway')
  assert.equal(label(route('remarkables'), 2000).name, 'Homeward Bound')
  assert.equal(label(route('hirafu'), 1400).name, 'センター  Center')
  assert.equal(label(route('hirafu'), 3000).colour, 'green')
})

test('piste markers distinguish the couloir, single diamonds, blue squares and Swiss numbers', () => {
  const c = route('corbet')
  assert.equal(label(c, 275).symbol, 'double')
  assert.equal(label(c, 455).symbol, 'diamond')
  assert.equal(label(c, 2420).symbol, 'square')
  assert.equal(label(route('whistler'), 200).symbol, 'square')
  const swiss = label(route('zermatt'), 9010)
  assert.equal(swiss.number, '62')
  assert.equal(swiss.name, 'Furgg – Furi')
  assert.equal(swiss.colour, 'black')
})

test('Caron shows the chosen line at the split, then the same valley pistes on both routes', () => {
  const data = decode(gunzipSync(readFileSync(new URL('../src/tour/data/caron.bin', import.meta.url))))
  const c = buildTour(data, 'race', tour.caron)
  const { split, loop } = c.fork
  assert.equal(label(c, split - 0.1).name, 'Col de l’Audzin')
  assert.equal(label(c, split).name, 'Raccourci')
  assert.equal(label(loop, split).name, 'Cime')
  assert.equal(label(loop, 1229).colour, 'red')
  assert.equal(label(loop, 1230).colour, 'black')
  for (const s of [1000, 1156, 1974, 1975, 5175, 10205, 17395, c.finish]) {
    assert.deepEqual(label(loop, s + loop.finish - c.finish), label(c, s))
  }
  assert.equal(label(loop, 18_499).name, 'Village')
})
