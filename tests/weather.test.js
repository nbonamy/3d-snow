import test from 'node:test'
import assert from 'node:assert/strict'
import { createModelBuilder } from '@nbonamy/3d'
import { start } from '../src/run.js'
import { powder, track } from '../src/spray.js'

function rider() {
  return start('freeride', { launch: 18, height: () => 1450, centre: () => 0, depth: () => 0 })
}

function atmosphere(r, weather, t, night = false) {
  let sprites
  powder(Math.random, weather, night)({ setSprites: (s) => (sprites = s) }, r, t, 0, false)
  return sprites
}

test('clear runs keep fine crystals without the floating banks of snow', () => {
  const r = rider()
  for (const night of [false, true]) {
    const clear = atmosphere(r, 'sunny', 5, night)
    const fog = atmosphere(r, 'fog', 5, night)
    const snow = atmosphere(r, 'snow', 5, night)
    assert.ok(clear.length > 0 && clear.every((p) => p.size < 0.1))
    assert.deepEqual(clear, fog.filter((p) => p.textured === false))
    assert.ok(fog.some((p) => p.size > 1 && p.opacity > 0))
    assert.ok(snow.some((p) => p.size > 1 && p.opacity > 0))
  }
})

test('snow falls in world space, stays around the rider and freezes on pause', () => {
  const r = rider()
  r.x = -28
  r.s = 1295
  r.y = r.course.height(r.x, r.s)
  const flakes = (weather, t) => atmosphere(r, weather, t).filter((p) => p.textured === false)
  const a = flakes('snow', 5)
  const b = flakes('snow', 5.1)
  assert.ok(a.length > flakes('sunny', 5).length * 5)
  assert.ok(a.every((p) => Math.abs(p.x - r.x) < 22))
  assert.ok(a.filter((p, i) => b[i].y < p.y).length > 0.9 * a.length)
  assert.deepEqual(a, flakes('snow', 5))
})

test('open-world weather follows the skier on southbound and cross-valley descents', () => {
  const r = rider()
  Object.assign(r, { x: -3221, s: 5000, travelled: 32400 })
  Object.assign(r.course, {
    network: true,
    world: () => assert.fail('open-world particles are already in world space'),
    height: (x, s) => 1450 + 0.25 * (x - r.x) - 0.2 * (s - r.s),
  })
  for (const heading of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    r.heading = heading
    for (const weather of ['snow', 'sunny', 'fog']) {
      const sprites = atmosphere(r, weather, 61)
      const grains = sprites.filter((p) => p.textured === false)
      const ahead = (p) => (p.x - r.x) * Math.sin(heading) - (p.z + r.s) * Math.cos(heading)
      assert.ok(grains.every((p) => Math.hypot(p.x - r.x, p.z + r.s) < 33))
      assert.ok(grains.filter((p) => ahead(p) >= 1).length > grains.length * 0.3)
      const wisps = sprites.filter((p) => p.aspect === 4)
      assert.equal(wisps.length > 0, weather !== 'sunny')
      for (const p of wisps) {
        const clearance = p.y - r.course.height(p.x, -p.z)
        assert.ok(clearance >= 0.5 && clearance <= 3.5 && ahead(p) >= 9.99)
      }
    }
  }
})

test('tracks follow distance travelled and clear with the spray after a lift', () => {
  const r = rider()
  Object.assign(r, { leg: 0, travelled: 0, s: 500, heading: Math.PI, board: Math.PI })
  r.course.network = true
  const spray = powder(() => 0.5)
  const b = createModelBuilder(64)
  const stroke = track(b)
  const scene = { model: b.finish() }
  const { position } = scene.model.geometry.attributes
  for (let i = 1; i <= 3; i++) {
    r.time = i / 20
    r.travelled++
    r.s--
    stroke(scene, r)
    assert.ok(spray(null, r, r.time, 0.05, false).length)
  }
  const trail = Array.from({ length: position.count }, (_, i) => -position.getZ(i))
  assert.ok(trail.includes(498) && trail.includes(497))
  Object.assign(r, { leg: 1, s: 900, time: 0.2, air: 1 })
  stroke(scene, r)
  for (let i = 0; i < position.count; i++) assert.ok(position.getY(i) < 0)
  assert.deepEqual(spray(null, r, r.time, 0.05, false), [])
})
