import { zone } from '@nbonamy/3d-engine-snow/math.js'
import { railX } from '@nbonamy/3d-engine-snow/rails.js'

const { abs, sin, max } = Math
const grade = 0.265
const fall = (s) => -grade * s

// Entry, lateral position, length, shape and optional sideways transfer in metres.
// The box at the top is wide enough for a pair of riders to share.
const rails = [
  [86, 0, 20, 'box', 0, 3.2],
  [94, 11, 23, 'rail'],
  [146, -11, 24, 'rainbow'],
  [170, 11, 17, 'box', -2],
  [234, -4, 25, 'kink'],
  [301, 9, 20, 'rail', -3],
  [323, -12, 24, 'box', 2],
  [385, 0, 28, 'rainbow'],
  [466, -12, 22, 'kink'],
  [520, 13, 25, 'box', -4],
  [570, 7.5, 28, 'rail', -5],
  [619, -9, 28, 'rainbow'],
  [702, -5.5, 22, 'box', 3],
  [754, 11, 24, 'kink', -2],
  [787, -10, 25, 'rail', 2],
  [886, 0, 29, 'kink'],
  [965, 11, 27, 'rainbow'],
  [1064, -7, 24, 'rail', 4],
  [1106, 8, 24, 'box', -3],
].map(([s, x, length, kind, transfer = 0, width]) => ({
  s,
  x,
  length,
  kind,
  width: width ?? (kind === 'box' ? 1.65 : 0.32),
  grade,
  slope: transfer / length,
  end: s + length,
}))

// Each lip has a flat deck across its width, a curved transition, a knuckle
// and a steeper landing. The final jump also has its own short start.
function jump(s, x, rise, half = 3.3) {
  const big = rise >= 8
  return { s, x, rise, half, big, radius: half + (big ? 5 : 2.65), length: big ? 24 : 15 }
}
// Keep both starting lanes and their edges on the same flat face or
// clear of the sides. Even glancing a transition changes the approach speed.
const jumps = [
  jump(104, -10, 3.3),
  jump(161, 0, 4.1),
  jump(242, 7.5, 4.7),
  jump(307, -2, 3.8, 3.5),
  jump(398, -11, 4.8),
  jump(413, 11, 3.3),
  jump(487, 1, 5.1, 4.8),
  jump(569, -7.5, 3.7),
  jump(664, 7.5, 4.5),
  jump(745, -11, 3.8),
  jump(777, 2, 5.25, 3.5),
  jump(856, -10, 3.45),
  jump(889, 11, 4.3),
  jump(987, -2, 5.35, 4.7),
  jump(1062, 7.5, 3.45),
  jump(1214, 0, 8.9, 7.5),
]

function line(id, name, finish, jumps, rails) {
  const single = id === 'bigair'
  const lip = jumps.at(-1).s
  const centre = single ? () => 0 : (s) => zone(s, 135, 1160, 170) * 2.3 * sin((s - 60) * 0.017)
  const width = (s) => (single ? 16 : 21) + 3 * zone(s, lip + 8, finish + 40, 35)
  // Index by 10 m slices. The terrain, particles and physics all sample height.
  const bins = Array.from({ length: Math.ceil(finish / 10) }, (_, i) => ({
    kickers: jumps.filter((j) => j.s - j.length < (i + 1) * 10 && j.s + 40 >= i * 10),
    entries: rails.filter((q) => q.s - 7 < (i + 1) * 10 && q.s + 3 >= i * 10),
  }))
  const level = (s) => fall(s) - (single ? s : max(0, s - lip + 64)) * 0.066
  function height(x, s) {
    const u = x - centre(s)
    const side = max(0, abs(u) - width(s) + 4)
    let y = level(s) + 0.095 * side * side
    // Scooped sidewalls through the middle rail garden and a broad stadium outrun.
    if (!single) y += 0.06 * zone(s, 420, 925, 98) * max(0, abs(u) - 13) ** 2
    const bin = bins[Math.floor(s / 10)]
    if (!bin) return y
    for (const q of bin.entries) {
      const t = s - q.s
      if (t <= -7 || t >= 3) continue
      const d = abs(x - railX(q, s))
      const half = q.width / 2 + 0.55
      const ramp = t < 0 ? zone(t, -7, 7, 7) : (1 - t / 3) ** 2
      y += 0.61 * ramp * zone(d, -half - 1.1, half + 1.1, 1.1)
    }
    for (const j of bin.kickers) {
      const t = s - j.s
      const d = abs(x - j.x)
      if (t <= -j.length || t >= 40 || d >= j.radius) continue
      const transition =
        t <= 0
          ? (1 + t / j.length) ** 2
          : 0.42 * zone(t, -28, j.big ? 40 : 24, j.big ? 23 : 15) +
            0.58 * max(0, 1 - t / (j.big ? 6 : 4)) ** 2
      y += j.rise * transition * zone(d, -j.radius, j.radius, j.radius - j.half)
    }
    return y
  }
  const course = {
    id,
    finish,
    centre,
    width,
    height,
    jumps,
    rails,
    park: true,
    stadium: jumps.at(-1),
    // Build speed on the run-in so the first feature arrives at riding pace.
    launch: single ? 16.5 : 12.3,
    limit: single ? 31 : 25.5,
    drag: single ? 0.0028 : 0.0048,
    icy: () => false,
    depth: () => 0,
    hazards: [],
    gates: [],
  }
  return { id, name, finish, course }
}

export const parks = {
  park: line('park', 'Slopestyle', 1350, jumps, rails),
  bigair: line('bigair', 'Big Air', 280, [jump(144, 0, 8.9, 7.5)], []),
}

export const parkRide = (run, ride) => run === 'freestyle' && (ride === 'board' || ride === 'skis')
