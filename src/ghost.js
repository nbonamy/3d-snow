import { railTop, railAt, slideYaw } from '@nbonamy/3d-engine-snow/rails.js'
import { sample, trailCourse } from './arcade.js'
import { clamp } from './run.js'

const { sin, cos, atan2, hypot, abs, PI } = Math
const angle = (n) => atan2(sin(n), cos(n))

function position(course, [, s, x, air]) {
  const { e, n, bearing } = course.world ? course.world(x, s) : { e: x, n: s, bearing: 0 }
  return { e, n, bearing, y: course.height(x, s) + air }
}

// Old recordings contain only the line. Measure its tangent and bend on
// the mountain itself, including turns of the piste's coordinate frame.
function inferPose(a, p, b, dt) {
  const direction = atan2(b.e - a.e, b.n - a.n)
  const heading = angle(direction - p.bearing)
  let turn = 0
  if (hypot(p.e - a.e, p.n - a.n) > 0.4 && hypot(b.e - p.e, b.n - p.n) > 0.4) {
    const entry = atan2(p.e - a.e, p.n - a.n)
    const exit = atan2(b.e - p.e, b.n - p.n)
    turn = clamp((2 * angle(exit - entry)) / dt, -1, 1)
  }
  return [heading, 0.29 * turn, turn, 0.85 * turn, abs(turn)]
}

export function ghostPose(frames, course, time, ride = 'board') {
  course = trailCourse(frames, course)
  const ms = time * 1000
  if (ms > frames.at(-1)[0]) return null
  const frame = sample(frames, ms)
  const [, s, x, clearance] = frame
  const before = sample(frames, ms - 140)
  const after = sample(frames, ms + 140)
  const dt = (after[0] - before[0]) / 1000
  const a = position(course, before)
  const p = position(course, frame)
  const b = position(course, after)
  const [
    heading,
    pivot,
    turn,
    lean,
    pressure,
    tuck = 0,
    drift = 0,
    braking = 0,
    grab = 0,
    impact = 0,
    yaw = 0,
    pitch = 0,
  ] = frame.length === 4 ? inferPose(a, p, b, dt) : frame.slice(4)
  const rate = (i) => (frame.length === 4 ? 0 : -angle(after[i] - before[i]) / (2 * PI * dt))
  const speed = hypot(b.e - a.e, b.n - a.n) / dt
  // The recorded height and yaw already describe a slide. Recover the
  // supporting surface so the feet and poles follow it during replay.
  const index = course.rails && railAt(course, x, s)
  const rail = index && abs(p.y - railTop(course.rails[index - 1], s)) < 0.08 ? index : 0
  const slide = rail ? (2 * Math.asin(abs(sin(yaw)))) / PI : 0
  const backwards = !!rail && cos(yaw) < 0
  return {
    course,
    ride,
    time,
    s,
    x,
    y: p.y,
    speed,
    vy: (b.y - a.y) / dt,
    rail,
    slide,
    backwards,
    air: clearance > 0 && !rail ? 0.25 : 0,
    heading,
    board: heading + pivot,
    turn,
    lean,
    pressure,
    slip: speed * sin(pivot),
    ice: !clearance && course.icy?.(x, s),
    tuck,
    drift,
    braking,
    grab,
    impact,
    // These are already the combined switch, trick and landing angles.
    settle: yaw - (backwards ? PI : 0) - slideYaw({ backwards, slide }),
    settlePitch: pitch,
    spin: 0,
    flip: 0,
    spinRate: rate(14),
    flipRate: rate(15),
    trackTravel: cos(yaw) < 0 ? -s : s,
    stumble: 0,
  }
}

// Work in the player's actual heading so passing across a steep traverse
// fades the ghost just as smoothly as riding straight through it.
export function ghostOpacity(player, other) {
  const dx = other.x - player.x,
    ds = other.s - player.s
  const ahead = ds * cos(player.heading) + dx * sin(player.heading)
  const side = dx * cos(player.heading) - ds * sin(player.heading)
  const separation = hypot(Math.max(0, ahead) / 3, side / 1.5, (other.y - player.y) / 2)
  return 0.62 * clamp((separation - 0.1) / 0.9) * clamp(1 + ahead / 2.3) * clamp((155 - hypot(dx, ds)) / 35)
}
