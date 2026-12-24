import { createRun, move, dodge, reward, dt, mix } from '@nbonamy/3d-engine-snow/run.js'
import { slopes, gateRadius } from './courses.js'
import { parks, parkRide } from './park.js'

// Keep the run controls and scoring helpers available to the HUD, ghosts and replays.
export {
  airLabel,
  canPop,
  canTrick,
  coast,
  coasting,
  hasRotation,
  landingPoints,
  multiplier,
  perfectBonus,
  releasePose,
  ridingPitch,
  ridingYaw,
  trickScore,
} from '@nbonamy/3d-engine-snow/run.js'
export * from './courses.js'

export function start(mode = 'race', slope = 'ambre', ride = 'board') {
  const course =
    typeof slope === 'string' ? (parks[slope]?.course ?? slopes[slope].modes[mode]) : (slope.direct ?? slope)
  if (course.stadium && !parkRide(mode, ride))
    throw new Error('Snow Park requires Freestyle on skis or a snowboard')
  return createRun(mode, course, ride)
}

// Compare riders at the same place before and after a fork. Both lines
// still use their full physical length for movement and displayed distance.
export const progress = ({ course, s }) => course.progress?.(s) ?? s
export const gateSeconds = 2
export const gatePenalty = ({ next, hits, pendingGates = 0 }) => gateSeconds * (next - hits - pendingGates)
export const score = (r) => (r.mode === 'freestyle' ? r.points : r.time + gatePenalty(r))

// A clean gate settles the misses since the previous one. Keep elapsed time
// untouched for physics and replays, even when a shortcut skips several gates.
function crossGates(r, s, x) {
  const { gates } = r.course
  const before = gatePenalty(r)
  while (r.next < gates.length && gates[r.next].s <= r.s) {
    const g = gates[r.next++]
    const crossingX = r.s === s ? r.x : mix(x, r.x, (g.s - s) / (r.s - s))
    r.passed = g.s >= s && Math.abs(crossingX - g.x) <= gateRadius
    if (r.passed) {
      r.hits++
      r.pendingGates = 0
      reward(r, 'Gate', 2)
    } else {
      r.chain = 0
      r.pendingGates++
    }
  }
  if (r.finished) r.pendingGates = 0
  r.splitPenalty = gatePenalty(r) - before
  r.split = r.time
}

export function advance(r, input) {
  if (r.finished) return
  const { s, x, course } = r
  move(r, input)
  const fork = course.fork
  if (fork && s < fork.split && r.s >= fork.split) {
    const crossing = mix(x, r.x, (fork.split - s) / (r.s - s))
    if (crossing > course.centre(fork.split) + fork.offset) r.course = fork.loop
  }
  r.time += dt
  dodge(r)
  r.peak = Math.max(r.peak, r.speed)
  r.finished = r.s === r.course.finish
  const gate = r.course.gates[r.next]
  if ((gate && r.s >= gate.s) || (r.finished && r.pendingGates)) crossGates(r, s, x)
}
