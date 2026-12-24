import test from 'node:test'
import assert from 'node:assert/strict'
import { createModelBuilder } from '@nbonamy/3d'
import { centre, courses, width } from '../src/run.js'
import { mountain } from '../src/mountain.js'

test('the frozen cascade stays outside the rideable line and joins across terrain chunks', () => {
  const builder = createModelBuilder(64, { seed: 67 })
  const course = courses.freestyle // no obstacles within the run
  mountain(builder, 0, course)
  const { position, pigment } = builder.finish().geometry.attributes
  const seams = new Map([560, 580, 600, 620, 640].map((s) => [s, new Map()]))
  for (let i = 0; i < position.count; i++) {
    if (pigment.getW(i) !== 27) continue
    const x = position.getX(i)
    const y = position.getY(i)
    const s = -position.getZ(i)
    assert.ok(x > centre(s) + width(s), `ice inside run at ${s} m`)
    const seam = seams.get(s)
    if (!seam) continue
    const point = [x, y].join()
    seam.set(point, (seam.get(point) ?? 0) + 1)
  }
  for (const [s, seam] of seams) {
    // Shared vertices occur twice. The narrow icicles can add isolated points.
    const joined = [...seam.values()].filter((count) => count === 2)
    assert.ok(joined.length >= seam.size * 0.9 && joined.length > 0, `open seam at ${s} m`)
  }
})

test('the chase camera clears a passed outcrop and restores it on restart', () => {
  const builder = createModelBuilder(64, { seed: 67 })
  const setup = mountain(builder, 0, courses.freeride)
  const model = builder.finish()
  const update = setup(model)
  const outcrop = courses.freeride.hazards.find((h) => h.s === 604)
  const indices = () => model.geometry.index.array.slice(0, model.geometry.drawRange.count)
  update(602, outcrop.x, outcrop.x, 598)
  const before = indices()
  update(607, outcrop.x, outcrop.x, 603)
  assert.ok(indices().some((v, i) => !v && before[i]))
  update(0, 0, 0, -4)
  update(602, outcrop.x, outcrop.x, 598)
  assert.ok(indices().every((v, i) => before[i] === v))
})
