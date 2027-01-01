import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { decode } from '../src/tour/course.js'

function terrain(id) {
  return decode(gunzipSync(readFileSync(new URL('../src/tour/data/' + id + '.bin', import.meta.url))))
}

for (const [id, name, elevation] of [
  ['everest', 'Everest', 8848.86],
  ['montblanc', 'Mont Blanc', 4807.47],
]) {
  const { peaks, sample, summit, tile } = terrain(id)
  test(name + ' starts on the highest ground, including the shoulder behind the rider', () => {
    const [e, n] = peaks.find((p) => p.name === name).at
    assert.ok(Math.abs(sample(e, n) - elevation) < 0.05)
    for (let x = e - 144; x <= e + 144; x += 2)
      for (let y = n - 144; y <= n + 144; y += 2)
        assert.ok(sample(x, y) <= elevation + 0.1, 'higher ground at ' + [x, y])
  })

  test(name + ' has no height steps between the detailed and distant terrain grids', () => {
    // The 8 m tile boundaries also cover every 16, 32 and 64 m boundary.
    const step = tile * 8
    const check = (a, b, x, y) => {
      if (a && b) assert.ok(Math.abs(a - b) < 0.25, 'height discontinuity at ' + [x, y])
    }
    for (let x = -12288; x <= 12288; x += step) {
      for (let y = -12288; y <= 12288; y += 16) {
        check(sample(x - 0.01, y), sample(x + 0.01, y), x, y)
        check(sample(y, x - 0.01), sample(y, x + 0.01), y, x)
      }
    }
  })

  test(name + ' lookout points match the survey and sit on local high ground', () => {
    const survey = JSON.parse(readFileSync(new URL('../public/tour/' + id + '.json', import.meta.url)))
    assert.deepEqual(
      peaks.map(({ name, at, altitude, offset }) => [name, ...at, altitude, ...(offset ? [offset] : [])]),
      survey.peaks,
    )
    for (const { name, at, altitude, offset = 0 } of peaks) {
      const height = sample(...at)
      assert.equal(Math.round(height + offset), altitude, name + ' at ' + height)
      // Allow for rounding between the 8 m and 16 m grids at Courmayeur.
      for (let x = -176; x <= 176; x += 8)
        for (let y = -176; y <= 176; y += 8)
          assert.ok(sample(at[0] + x, at[1] + y) <= height + 0.2, name + ' is on a shoulder')
      // The permanent 16 m patch stays in place as the other grids move.
      if (Math.max(...at.map((v, i) => Math.abs(v - summit[i]))) < 960)
        assert.ok(at.every((v, i) => (v - summit[i]) % 16 === 0), name + ' falls between vertices')
    }
  })
}
