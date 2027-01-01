// Fabric and bamboo cues for the two high mountain descents.
const graphite = [0.026, 0.043, 0.069, 8]
const scarlet = [0.97, 0.035, 0.014, 8]
const gold = [1.18, 0.56, 0.022, 8]
const white = [0.96, 1, 1.05, 8]
const snow = [0.85, 0.89, 0.97, 23]
const tape = [1.95, 0.58, 0.09, 29]
export const flags = [[0.033, 0.19, 0.82, 8], white, scarlet, [0.05, 0.5, 0.21, 8], gold]
const { sin, cos, PI } = Math

// A sagging line stretches between two anchors. Hang each flag by its
// leading edge and let the loose edge curl away from the pole.
export function bunting(b, a, end, colours) {
  const count = Math.ceil(Math.hypot(end[0] - a[0], end[2] - a[2]) / 0.6)
  const sag = Math.min(1.25, count * 0.05)
  const point = (t) => [
    a[0] + (end[0] - a[0]) * t,
    a[1] + (end[1] - a[1]) * t - sag * 4 * t * (1 - t),
    a[2] + (end[2] - a[2]) * t,
  ]
  for (let i = 0; i < count; i++) {
    b.rod(point(i / count), point((i + 1) / count), 0.014, graphite, 0.014, 3)
    b.patch(2, 2, (u, v) => {
      const [x, y, z] = point((i + 0.08 + u * 0.84) / count)
      const wind = (1 - v) * (0.32 + 0.09 * sin(7 * u + i * 2.4))
      return [x + wind * 0.37, y - (1 - v) * (0.52 - wind * 0.5), z - wind]
    }, colours[i % colours.length])
  }
}

// A ledge cut into the slope under each dome. On the Lhotse Face the
// two ends of a tent can sit more than two metres apart in elevation.
function platform(b, c, e, y, n, radius) {
  b.patch(14, 4, (u, v) => {
    const a = u * -2 * PI
    const d = radius * (0.94 + v * (1.12 + 0.11 * sin(3 * a + e) + 0.08 * cos(5 * a + n)))
    const x = e + d * sin(a)
    const z = -n + d * cos(a)
    const foot = Math.min(y - 0.15, c.ground(x, -z) - 0.63)
    const fall = Math.max(0, (v - 0.25) / 0.75)
    return [x, y + 0.02 + (foot - y) * fall ** 1.45, z]
  }, snow)
}

function tent(b, night, radius, fabric) {
  const h = radius * 0.91
  const fly = night ? [fabric[0] * 0.77, fabric[1] * 0.5, fabric[2], 29] : fabric
  const dome = (u, v) => {
    const a = u * 2 * PI
    const r = radius * (1 - 0.044 * Math.abs(sin(4 * a))) * cos(v * 1.565)
    return [r * sin(a), 0.14 + h * sin(v * 1.565), r * cos(a)]
  }
  b.cyl(0, 0.09, 0, radius, 0.18, graphite, radius, null, 12)
  b.patch(16, 5, dome, fly)
  // Two crossed pole arcs, a dark vestibule, and a storm flap.
  for (const start of [0.125, 0.375]) {
    const arc = Array.from({ length: 11 }, (_, i) =>
      dome(start + (i > 5 ? 0.5 : 0), 1 - Math.abs(i / 5 - 1)))
    b.tube(arc, 0.024, graphite, false, 10)
  }
  b.patch(5, 4, (u, v) => {
    const [x, y, z] = dome(0.14 * (u - 0.5) * (1 - 0.39 * v), v * 0.49)
    return [x, y, z + 0.044 + 0.24 * (1 - v)]
  }, graphite)
  b.patch(4, 1, (u, v) => {
    const [x, y, z] = dome(0.108 * (u - 0.5), 0.46 + v * 0.09)
    return [x, y, z + 0.2 * (1 - v)]
  }, scarlet)
  for (const side of [-1, 1]) {
    b.rod(dome(side * 0.125, 0.4), [side * radius * 1.33, -0.23, radius], 0.012, gold, 0.012, 3)
  }
}

export function camp(b, c, night, { s, side, count = 6, offset = 6, seed = 1 }) {
  // Keep the site stable between weather, game modes and race replays.
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const cols = Math.ceil(Math.sqrt(count * 1.6))
  const place = (station, extra) => {
    const x = c.centre(station) + side * (c.width(station, side) + offset + extra)
    const { e, n, bearing } = c.world(x, station)
    return { e, n, y: c.ground(e, n), bearing }
  }
  for (let i = 0; i < count; i++) {
    const along = (i % cols - (cols - 1) * 0.5) * 7.5
    const row = Math.floor(i / cols)
    const { e, n, y: ground, bearing } = place(s + along + random() * 2 - 1, 6 * row + random() * 1.8)
    const yaw = -bearing - side * (0.35 + random() * 1.35)
    const radius = 1.4 + random() * 0.45
    const y = ground + 0.26
    platform(b, c, e, y, n, radius)
    b.group(e, y, -n, yaw, () => {
      tent(b, night, radius, random() > 0.35 ? gold : scarlet)
      if (i % 3) return
      b.box(radius + 0.22, 0.21, 0.22, 0.42, 0.56, 0.73, graphite)
      b.box(radius + 0.22, 0.49, 0.22, 0.47, 0.08, 0.78, gold)
    })
  }
  const anchors = [-1, 1].map((k) => {
    const { e, y, n } = place(s + k * 5, -2.4)
    b.rod([e, y - 0.6, -n], [e, y + 3.4, -n], 0.044, graphite, 0.035, 5)
    return [e, y + 3.28, -n]
  })
  bunting(b, ...anchors, flags)
}

// A narrow pennant on each side shows the next stretch of open snow.
// A larger flag with a single white chevron points into sharper bends.
function wand(b, side, colour, arrow, turnHeight = 0) {
  const high = turnHeight ? Math.min(turnHeight, 5.4) : 1.92
  const w = turnHeight ? 3.24 : 0.81
  const h = turnHeight ? 1.74 : 0.49
  b.box(0, high / 2 - 0.25, 0, 0.07, high + 0.6, 0.07, graphite)
  b.box(0, high - h - 0.2, 0, 0.09, 0.26, 0.09, colour)
  function cloth(u, v, lift = 0) {
    return [side * w * u, high - h * ((1 - v) * (1 - 0.76 * u) + 0.48 * u), lift + 0.08 * sin(u * 7)]
  }
  b.patch(6, 1, (u, v) => cloth(side > 0 ? u : 1 - u, v), colour)
  if (turnHeight) {
    b.patch(2, 2, (u, v) => {
      const along = 0.12 + (side > 0 ? u : 1 - u) * 0.16 + 0.2 * (1 - Math.abs(v * 2 - 1))
      return cloth(along, 0.1 + v * 0.8, 0.06)
    }, arrow)
  }
}

export function summitPennants(b, c, turns, night, fog) {
  const colour = fog ? [4, 0.08, 0.01, 29] : night ? [0.71, 0.025, 0.01, 29] : scarlet
  const arrow = fog ? [11, 6, 0.65, 29] : night ? tape : [1.32, 1.42, 1.59, 29]
  for (const { e, y, n, yaw, dir, h } of turns) {
    b.group(e, y, -n, yaw, () => wand(b, dir, colour, arrow, h))
  }
  for (let s = 22; s < c.finish - 18; s += fog ? 24 : 36) {
    const w = Math.min(24, c.width(s))
    for (const side of [-1, 1]) {
      if (turns.some((t) => t.dir === -side && Math.abs(t.s - s) < 14)) continue
      const { e, n, bearing } = c.world(c.centre(s) + side * w, s)
      b.group(e, c.ground(e, n), -n, -bearing, () => wand(b, side, colour))
    }
  }
}

export function summitFinish(b, c, panel, night, at) {
  // Hang the finish from guyed masts on either side of the runout.
  const s = c.finish
  const w = c.width(s) + 0.9
  const x = c.centre(s)
  const heights = [-1, 1].map((k) => c.height(x + k * w, s))
  const top = Math.max(...heights, c.height(x, s)) + 8.5
  for (const k of [-1, 1]) {
    const h = top - c.height(x + k * w, s)
    at(s, x + k * w, () => {
      b.cyl(0, h * 0.5 - 0.5, 0, 0.088, h + 1.3, graphite, 0.064, null, 6)
      b.cyl(0, 0.87, 0, 0.18, 2.4, night ? tape : scarlet, 0.18, null, 6)
      for (const z of [-3, 3]) b.rod([0, h, 0], [k * 1.8, -1.2, z], 0.024, gold, 0.024, 4)
    })
  }
  at(s, x, () => {
    const h = top - c.height(x, s)
    const span = Math.min(5.6, w * 0.75)
    for (const k of [-1, 1]) {
      const colours = c.id === 'everest' ? flags : [white, scarlet]
      bunting(b, [k * w, h, 0], [k * span, h - 0.5, 0], colours)
    }
    panel(b, c.settings.finishName, 0, h - 1.76, 0, 2 * span, 2.52)
  })
}
