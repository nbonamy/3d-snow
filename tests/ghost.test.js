import test from 'node:test'
import assert from 'node:assert/strict'
import { recorder } from '../src/arcade.js'
import { ghostPose, ghostOpacity } from '../src/ghost.js'
import { start, advance, ridingYaw, ridingPitch } from '../src/run.js'

const flat = { height: () => 0 }
const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) < tol, a + ' expected near ' + b)

test('position-only records follow the snow, lean through bends, jump and disappear at the end', () => {
  const frames = [
    [0, 0, 0, 0],
    [200, 4, 0, 0],
    [400, 8, 1, 0],
    [600, 12, 3, 2],
  ]
  const course = { height: (x, s) => x - s * 0.3 }
  const bank = ghostPose(frames, course, 0.2)
  near(bank.y, -1.2)
  assert.ok(bank.heading > 0 && bank.lean > 0 && bank.turn > 0)
  assert.equal(bank.air, 0)
  const jump = ghostPose(frames, course, 0.5)
  near(jump.x, 2)
  near(jump.s, 10)
  near(jump.y, 0)
  assert.ok(jump.air > 0 && jump.vy > 0)
  assert.equal(ghostPose(frames, course, 0.61), null)
})

test('old World Tour runs use world-space velocity relative to the course bearing', () => {
  const frames = [
    [0, 0, 0, 0],
    [100, 4, 0, 0],
    [200, 8, 0, 0],
  ]
  const course = { ...flat, world: (x, s) => ({ e: s / 2, n: -x, bearing: Math.PI / 2 }) }
  const pose = ghostPose(frames, course, 0.1)
  near(pose.speed, 20)
  near(pose.heading, 0)
  near(pose.lean, 0)
})

test('recorded stance and grabs replay independently of the player and rotate across the angle seam', () => {
  const capture = recorder()
  const r = {
    ...start('freestyle'),
    course: flat,
    x: 1,
    y: 3,
    air: 0.4,
    time: 0.1,
    s: 2,
    heading: -0.23,
    board: -0.31,
    turn: -0.9,
    lean: -0.58,
    pressure: 0.45,
    tuck: 0.6,
    drift: 0.9,
    braking: 0.25,
    grab: 0.72,
    impact: 0.1,
    spin: 0.45,
    flip: -0.45,
  }
  capture(r)
  const { frames } = capture({ ...r, time: 0.2, s: 4, spin: 0.55, flip: -0.55 })
  const g = ghostPose(frames, flat, 0.15)
  for (const k of [
    'heading',
    'board',
    'turn',
    'lean',
    'pressure',
    'tuck',
    'drift',
    'braking',
    'grab',
    'impact',
  ])
    near(g[k], r[k])
  near(Math.abs(ridingYaw(g)), Math.PI)
  near(Math.abs(ridingPitch(g)), Math.PI)
  near(g.y, 3)
  capture({ ...r, time: 0.3, s: 6, y: 0, air: 0, backwards: true, spin: 0, flip: 0 })
  near(Math.cos(ridingYaw(ghostPose(frames, flat, 0.3))), -1)
})

test('a recorded ground switch pivots through a half turn without a ghost jump', () => {
  const capture = recorder()
  const r = start('freeride')
  const { frames } = capture(r)
  for (let i = 0; i < 80; i++) {
    advance(r, { switchStance: i === 0 })
    capture(r)
  }
  const halfway = ghostPose(frames, r.course, 0.225)
  near(ridingYaw(halfway), Math.PI / 2, 0.05)
  assert.equal(halfway.air, 0)
  near(ridingYaw(ghostPose(frames, r.course, 0.5)), Math.PI)
})

test('a replay fades near the camera, directly on top of the player and far ahead', () => {
  const player = start()
  const visibility = (x, s, y = player.y) => ghostOpacity(player, { x, s, y })
  assert.equal(visibility(0, 0), 0)
  assert.ok(visibility(0, 1) > 0 && visibility(0, 1) < visibility(0, 6))
  assert.ok(visibility(0, 6) <= 0.8)
  assert.ok(visibility(1.7, 0) > 0.4)
  assert.ok(visibility(0, 0, player.y + 3) > 0.4)
  assert.equal(visibility(0, -3), 0)
  assert.equal(visibility(0, 250), 0)
})
