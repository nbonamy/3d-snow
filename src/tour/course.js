// North is world -Z, east is +X. The ride uses cross-track metres x and
// station s along the mapped line. A moving normal frame handles traverses
// and hairpins without straightening the mountain or steering the rider.
const { sin, cos, abs, max, min, floor, hypot } = Math
const sat = (x) => max(0, min(1, x))
const lerp = (a, b, f) => a + (b - a) * f
const key = (i, j) => i * 16384 + j

export function decode(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  const length = view.getUint32(0, true)
  const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length)))
  let offset = 4 + length
  const side = meta.tile + 1
  const size = side * side
  const layers = meta.levels.map(({ step, count }) => {
    const tiles = new Map()
    for (let k = 0; k < count; k++) {
      const col = view.getInt16(offset, true),
        row = view.getInt16(offset + 2, true)
      const base = view.getInt16(offset + 4, true),
        units = view.getUint16(offset + 6, true)
      offset += 8
      const data = new Float32Array(size)
      for (let i = 0; i < size;) {
        let v = 0
        for (let j = 0; j < side; j++, i++, offset += 2) {
          v = (v + view.getUint16(offset, true)) & 65535
          data[i] = base + v / units
        }
      }
      const cover = new Int8Array(bytes.buffer, bytes.byteOffset + offset, size)
      offset += size
      tiles.set(key(col, row), { data, cover })
    }
    return { step, tiles, span: step * meta.tile }
  })
  if (offset !== bytes.length) throw Error('Invalid terrain file')
  function sample(e, n, land = false) {
    for (let i = 0; i < layers.length; i++) {
      const { step, span, tiles } = layers[i]
      const x = floor(e / span),
        y = floor(n / span)
      const tile = tiles.get(key(x, y))
      if (!tile) continue
      const u = (e - x * span) / step,
        v = (n - y * span) / step
      const j = floor(u) + side * floor(v),
        a = u - floor(u),
        b = v - floor(v)
      const h = land ? tile.cover : tile.data
      const value = lerp(lerp(h[j], h[j + 1], a), lerp(h[j + side], h[j + side + 1], a), b)
      return land ? value / 63 : value
    }
    // Outside the outer edge, well beyond the camera's far plane.
    return 0
  }
  return { ...meta, sample }
}

// Let a broad shortcut cross a bend without folding back on itself. Limit
// how quickly successive cross-sections rotate in either direction. Only
// the coordinate frame moves. Keep each surveyed piste centre in place.
function sections(line, spacing, radius) {
  // Bound the change of angle from both ends of a turn, then take
  // the middle of those two envelopes to keep the curve centred.
  const turn = spacing / radius
  const high = line.map((p) => p[2])
  const low = high.slice()
  function constrain(i, j) {
    high[i] = max(high[i], high[j] - turn)
    low[i] = min(low[i], low[j] + turn)
  }
  for (let i = 1; i < line.length; i++) constrain(i, i - 1)
  for (let i = line.length - 2; i >= 0; i--) constrain(i, i + 1)
  return line.map(([e, n, angle, x, w], i) => {
    const bearing = lerp(angle, (high[i] + low[i]) / 2, sat((i * spacing) / 70))
    return [e + x * (cos(angle) - cos(bearing)), n - x * (sin(angle) - sin(bearing)), bearing, x, w, angle]
  })
}

export function buildTour(data, mode, settings = {}) {
  const { loop } = data
  const spacing = (data.finish + (data.runout ?? 0)) / (data.stations.length - 1)
  const frame = (line) => sections(line, spacing, settings.sectionRadius ?? 110)
  const stations = frame(data.stations)
  // Both pistes are on the same mountain. Snow ramps and forest clearings
  // must be present on both even when the two riders take different lines.
  const snow = { spacing, ramps: new Map(), clearing: new Set() }
  if (!loop || !settings.loop) return piste(data, mode, settings, stations, snow)

  const { split, join } = loop
  const merge = join * spacing
  const extra = (loop.stations.length - join) * spacing
  const alternate = loop.stations.concat(data.stations.slice(join))
  const scenic = frame(alternate)
  // Smoothing a sharp turn can affect the approach to it. Use the same
  // local coordinates up to the fork, then ease into the two headings.
  for (let i = 0; i * spacing < split + 52; i++) {
    const t = sat((i * spacing - split) / 52)
    stations[i] = stations[i].map((v, k) => lerp(scenic[i][k], v, t))
  }
  const direct = piste(data, mode, settings, stations, snow)
  const other = { ...data, stations: alternate, finish: data.finish + extra }
  const { common, offset } = settings.loop
  const options = { ...settings, ...settings.loop, finish: other.finish }
  // The valley starts the same distance below the junction on both pistes.
  options.shoulders = settings.shoulders
    .filter(([s]) => s > merge)
    .map(([a, b, w]) => [a + extra, b + extra, w])
  options.cuts = [
    ...settings.cuts.filter(([a]) => a < split),
    ...settings.loop.cuts,
    ...settings.cuts.filter(([a]) => a > merge).map(([a, b, c, w]) => [a + extra, b + extra, c + extra, w]),
  ]
  const long = piste(other, mode, options, scenic, snow, merge + extra)
  // Both pistes feed into one set of gates and kickers in the bowl.
  // They share the snow a little before their survey axes coincide.
  function shared(marker) {
    const { x, s } = marker
    if (s >= merge) return { ...marker, s: s + extra }
    const { e, n } = direct.world(x, s)
    return { ...marker, ...long.project(e, n, s + extra, x) }
  }
  const branch = { from: split, to: common + extra }
  for (const key of ['gates', 'jumps']) {
    long[key] = [
      ...direct[key].filter((m) => m.s < split),
      ...long[key].filter((m) => m.s >= split && m.s < branch.to),
      ...direct[key].filter((m) => m.s >= common).map(shared),
    ]
  }
  direct.fork = { split, merge, common, loop: long, offset }
  long.branch = branch
  long.direct = direct
  long.progress = (s) => s - extra * sat((s - split) / (merge + extra - split))
  return direct
}

function piste(data, mode, settings, stations, snow, clearTo = data.finish) {
  const { id, finish, sample } = data
  const { spacing, ramps, clearing } = snow
  const split = settings.loop && data.loop?.split
  // Keep the surveyed snow beyond a timing arch for the braking run.
  const extent = finish + (data.runout ?? 0)
  const last = stations.length - 1
  const park = mode === 'freestyle'
  const field = (s, k) => {
    const i = sat(s / extent) * last,
      j = min(last - 1, floor(i))
    return lerp(stations[j][k], stations[j + 1][k], i - j)
  }
  const centre = (s) => field(s, 3)
  // Keep the mapped piste for grooming, course markers, gates and kickers.
  // Look out across the snow on each side for a cliff, bank or tree line.
  function shoulder(side) {
    const room = stations.map(([e, n, bearing, x, w], i) => {
      const s = i * spacing
      const dx = side * cos(bearing),
        dn = -side * sin(bearing)
      e += (x + side * w) * cos(bearing)
      n -= (x + side * w) * sin(bearing)
      let previous = sample(e, n)
      let d = 0
      while (d < 80) {
        const a = e + dx * (d + 2),
          b = n + dn * (d + 2)
        const z = sample(a, b)
        if (abs(z - previous) > 3 || (d >= 4 && sample(a, b, true) > 0.12)) break
        previous = z
        d += 2
      }
      // Allow the last two metres up to the sampled edge.
      d += 2
      for (const [from, apex, end, metres] of settings.cuts ?? []) {
        if (s <= from || s >= end || side * metres <= 0) continue
        const t = s < apex ? (s - from) / (apex - from) : (end - s) / (end - apex)
        d = max(d, abs(metres) * t * t * (3 - 2 * t))
      }
      // The summer ground can be flat all the way through a hotel or a
      // lift queue. Leave just a strip of powder on busy snow fronts.
      for (const [from, end, metres] of settings.shoulders ?? [])
        if (s >= from && s <= end) d = min(d, metres)
      // The posts sit just outside the groomed snow. Taper both routes
      // to the same width so the whole approach fits beneath the gantry.
      if (split && abs(s - split) <= spacing) d = min(d, 0.6)
      return min(d, max(0, (finish - s - 6) * 0.45))
    })
    // Keep successive sections moving forward both along the survey
    // bearing and along their own normal, even at the inside of a bend.
    for (let i = 0; i < last; i++) {
      const a = stations[i],
        b = stations[i + 1]
      const angle = side * (b[2] - a[2])
      if (angle <= 0) continue
      for (const j of [i, i + 1]) {
        const [, , bearing, x, w, heading] = stations[j]
        const along = (b[0] - a[0]) * sin(bearing) + (b[1] - a[1]) * cos(bearing)
        const forward = (b[0] - a[0]) * sin(heading) + (b[1] - a[1]) * cos(heading)
        const safe = min(along - 0.18 * spacing, (forward - 0.25 * spacing) / cos(heading - bearing))
        room[j] = min(room[j], max(0, safe / angle - side * x - w))
      }
    }
    const taper = spacing * 0.92
    for (let i = 1; i <= last; i++) room[i] = min(room[i], room[i - 1] + taper)
    for (let i = last; i > 0; i--) room[i - 1] = min(room[i - 1], room[i] + taper)
    return room
  }
  const left = shoulder(-1),
    right = shoulder(1)
  function width(s, side = 0) {
    const groomed = field(s, 4)
    if (!side) return groomed
    const room = side > 0 ? right : left
    const i = sat(s / extent) * last,
      j = min(last - 1, floor(i))
    return groomed + lerp(room[j], room[j + 1], i - j)
  }
  const yaw = (s) => field(s, 5)
  function world(x, s) {
    const i = s / spacing,
      j = max(0, min(last - 1, floor(i)))
    const a = stations[j],
      b = stations[j + 1],
      f = i - j
    const axis = lerp(a[2], b[2], sat(f))
    const dx = b[0] - a[0],
      dy = b[1] - a[1]
    const e = a[0] + f * dx + x * cos(axis),
      n = a[1] + f * dy - x * sin(axis)
    // Moving across a bend changes how much ground one station covers.
    const scale = (dx * sin(axis) + dy * cos(axis) - x * (b[2] - a[2])) / spacing
    return { e, n, axis, bearing: lerp(a[5], b[5], sat(f)), scale: max(0.15, scale) }
  }
  // Clear vegetation only along the rideable shoulders.
  // Preserve the original elevation and leave the rest of the forest.
  const cell = (e, n) => key(floor(e / 2), floor(n / 2))
  for (const side of [-1, 1]) {
    for (let s = 0; s <= clearTo; s++) {
      const edge = width(s, side) + 2
      for (let d = edge; d >= width(s) - 1; d--) {
        const { e, n } = world(centre(s) + d * side, s)
        clearing.add(cell(e, n))
      }
    }
  }
  const terrain = {
    ...data,
    sample(e, n, land) {
      const v = sample(e, n, land)
      return land && clearing.has(cell(e, n)) ? min(v, -0.02) : v
    },
  }
  function locate(e, n) {
    let best = Infinity,
      s = 0
    for (let i = 0; i <= last; i++) {
      const p = stations[i],
        d = (p[0] - e) ** 2 + (p[1] - n) ** 2
      if (d < best) {
        best = d
        s = i * spacing
      }
    }
    return project(e, n, s)
  }
  // Recover course position from a physical step. On an inside cut the
  // survey line can turn sharply away, compressing several metres into one.
  function project(e, n, s, x = 0) {
    for (let i = 0; i < 4; i++) {
      const p = world(x, s)
      const dx = e - p.e,
        dn = n - p.n
      const along = dx * sin(p.axis) + dn * cos(p.axis)
      x += dx * cos(p.axis) - dn * sin(p.axis)
      if (abs(along) < 1e-6) break
      s += along / p.scale
    }
    return { s, x }
  }
  const jumps = []
  function ground(e, n) {
    let z = sample(e, n)
    if (!park) return z
    const nearby = ramps.get(key(floor(e / 32), floor(n / 32)))
    if (!nearby) return z
    for (const j of nearby) {
      const u = (e - j.e) * j.cos - (n - j.n) * j.sin
      const v = (e - j.e) * j.sin + (n - j.n) * j.cos
      if (abs(u) > j.radius || v <= -18 || v >= 9) continue
      const w = sat((j.radius - abs(u)) / (0.45 * j.radius))
      z += j.rise * (v <= 0 ? (1 + v / 18) ** 2 : (1 - v / 9) ** 2) * w * w * (3 - 2 * w)
    }
    return z
  }
  const height = (x, s) => {
    const { e, n } = world(x, s)
    return ground(e, n)
  }
  const depth = (x, s) => {
    const edge = sat((abs(x - centre(s)) / width(s) - 0.63) / 0.37)
    return (settings.powder ?? 0.08) + (0.85 - (settings.powder ?? 0.08)) * edge
  }
  // Race and Freestyle are removable layers. Freeride keeps all the real
  // changes in pitch, with optional pops where the hill rolls away.
  const gates = []
  if (mode === 'race') {
    for (let s = 77, i = 0; s < finish - 32; i++, s = Math.round(s + 52 + 11 * sin(i * 1.72))) {
      if (settings.unmarked && s >= settings.unmarked[0] && s < settings.unmarked[1]) continue
      if (split && abs(s - split) < 30) continue
      const side = gates.length % 2 ? 1 : -1
      // Narrow the slalom on exposed faces. A hand-placed gate at a bend
      // still takes priority over the local limit on the offset.
      const span = min(max(0, width(s) - 4.5), width(s) * 0.48, 8.5 + 3 * cos(i * 1.12))
      const offset = settings.gateOffsets?.[s] ?? side * min(span, settings.gateSpan?.(s) ?? Infinity)
      gates.push({ s, x: centre(s) + offset })
    }
  }
  let previous = -100
  for (let s = 65; s < finish - 65; s += 5) {
    const lip = (s) => height(centre(s), s)
    const roll = 2 * lip(s) - lip(s + 13) - lip(s - 13)
    if (roll < 0.75 || s - previous < 65) continue
    jumps.push({ x: centre(s), s, radius: width(s) * 0.85, roller: true })
    previous = s
  }
  if (park) {
    for (const [s, side = 0, rise = 3.8] of settings.park ?? []) {
      const x = centre(s) + side * width(s)
      const { e, n, bearing } = world(x, s)
      const j = { s, x, rise, radius: min(10, 0.62 * width(s)), e, n, sin: sin(bearing), cos: cos(bearing) }
      for (let i = floor((e - 22) / 32); i <= floor((e + 22) / 32); i++) {
        for (let k = floor((n - 22) / 32); k <= floor((n + 22) / 32); k++) {
          const cell = key(i, k)
          if (!ramps.has(cell)) ramps.set(cell, [])
          ramps.get(cell).push(j)
        }
      }
      jumps.push(j)
    }
    jumps.sort((a, b) => a.s - b.s)
  }
  // Isolated outcrops can be passed on either side or cleared in the air.
  // Each rock shares its centre, half-width and height with the model.
  const hazards = []
  for (const [s, dx, radius, top] of settings.boulders ?? []) {
    hazards.push({ s, x: centre(s) + dx, radius, top, type: 'rock' })
  }
  // Mark the same padded lift supports in the scene and in the simulation.
  // Leave room for a building around each mapped terminal, just off the piste.
  const lifts = data.lifts.map((l) => {
    const points = l.points.map(([e, n], i) => {
      const stop = i === 0 || i === l.points.length - 1
      const { x, s } = locate(e, n)
      const dx = x - centre(s),
        reach = width(s, Math.sign(dx)),
        edge = abs(dx) - reach
      if (s > -16 && s < finish + 16 && edge < (stop ? 10 : 1)) {
        if (stop) {
          const p = world(centre(s) + (Math.sign(dx) || 1) * (reach + 10), s)
          e = p.e
          n = p.n
        } else if (s > 0 && s < finish) {
          hazards.push({ s, x, top: 15, radius: l.type === 'cable_car' ? 2.35 : 1.55, type: 'tower' })
        }
      }
      return { e, n, stop, z: ground(e, n), s, edge }
    })
    return { ...l, points }
  })
  hazards.sort((a, b) => a.s - b.s)
  for (const g of gates) {
    for (const h of hazards) if (abs(h.s - g.s) < 15 && abs(h.x - g.x) < 7) g.x = 2 * centre(g.s) - g.x
  }
  return {
    id,
    finish,
    centre,
    width,
    world,
    locate,
    project,
    yaw,
    ground,
    height,
    depth,
    park,
    gates,
    hazards,
    jumps,
    terrain,
    lifts,
    settings,
    icy: () => false,
    launch: 14,
    drag: settings.drag ?? 0.00335,
    limit: park ? 29 : (settings.limit ?? 36),
  }
}
