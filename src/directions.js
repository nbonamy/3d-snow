import { summitPennants } from './tour/expedition.js'

const { abs, atan2, sign, min, max } = Math

// Use the line through the measured centre of the trail, including where
// it crosses the survey axis on a traverse or a pair of linked turns.
export function directions(c) {
  const point = (s, x = c.centre(s)) => (c.world ? c.world(x, s) : { e: x, n: s })
  const ground = c.ground ?? c.height
  const bends = []
  // The exposed ridges have long, sweeping bends and no tree line.
  const threshold = c.settings?.expedition ? 0.2 : c.world ? 0.31 : 0.265
  for (let s = 32; s < c.finish - 28; s += 4) {
    const a = point(max(0, s - 36)),
      b = point(s),
      d = point(min(c.finish, s + 36))
    const u = b.e - a.e,
      v = b.n - a.n,
      x = d.e - b.e,
      z = d.n - b.n
    const turn = atan2(v * x - u * z, u * x + v * z)
    if (abs(turn) < threshold) continue
    bends.push({ at: s, dir: sign(turn), angle: abs(turn) })
  }
  const turns = []
  for (const { at, dir, angle } of bends.sort((a, b) => b.angle - a.angle)) {
    let s = max(24, at - 8)
    const gap = c.settings?.unmarked
    // The ridge above Corbet’s hides the actual left turn. Mount the
    // chevrons beyond the crossed poles and sight them from the run-in.
    const entry = gap && s >= gap[0] && s < gap[1]
    if (entry) {
      if (s > gap[0] + 23) continue
      s = gap[0] + 20
    }
    if (turns.some((t) => abs(s - t.s) < (dir === t.dir ? 84 : 36))) continue
    const x = c.centre(s) - dir * min(c.width(s) + (entry ? 4 : 0.8), 22)
    const p = point(s, x),
      eye = point(max(0, s - (entry ? 32 : 49)))
    const yaw = -atan2(p.e - eye.e, p.n - eye.n)
    const y = c.height(x, s)
    // Keep the entire face above the crest on the approach.
    const level = ground(eye.e, eye.n) + 2.35
    let h = max(3.85, c.height(c.centre(s), s) - y + 3.9)
    for (let i = 1; i < 12; i++) {
      const t = i / 12
      const snow = ground(eye.e + (p.e - eye.e) * t, eye.n + (p.n - eye.n) * t)
      h = max(h, level + (snow - level + 0.52) / t - y + 1.23)
    }
    h = min(7.5, h)
    // Set each foot on its own patch of snow. One side often sits high
    // on a bank while the opposite shoulder drops away.
    const count = angle > 0.59 ? 3 : 2
    const width = count * 1.83 + 0.41
    const posts = [-1, 1].map((k) => {
      const dx = k * (width / 2 - 0.47)
      const base = ground(p.e + dx * Math.cos(yaw), p.n + dx * Math.sin(yaw)) - y
      h = max(h, base + 3.62)
      return { x: dx, base }
    })
    turns.push({ s, x, dir, yaw, h, y, e: p.e, n: p.n, count, width, posts })
  }
  return turns.sort((a, b) => a.s - b.s)
}

function turnBoards(b, c, night, fog) {
  const charcoal = [0.017, 0.026, 0.043, 8],
    steel = [0.38, 0.46, 0.54, 9],
    snow = [0.86, 0.94, 1, 23]
  const amber = fog ? [12, 3.6, 0.035, 29] : night ? [1.48, 0.46, 0.02, 29] : [2.65, 1.14, 0.043, 29]
  const trim = night ? [0.51, 0.59, 0.63, 29] : [1.23, 1.26, 1.3, 8]
  // Give the arrows enough depth separation from the backing at the far
  // end of the Belleville valley, 13 km from the scene origin.
  const face = c.id === 'caron' ? 0.235 : 0.148
  const junction = c.fork ?? c.closedLoop
  for (const { s, e, n, y, yaw, dir, h, count, width: w, posts } of directions(c)) {
    // Let the two-way gantry guide the turn on the approach.
    if (junction && abs(s - junction.split) < 36) continue
    if (c.branch && (s < c.branch.from + 65 || s >= c.branch.to)) continue
    b.group(e, y, -n, yaw, () => {
      for (const { x, base } of posts) {
        b.box(x, (h + base - 0.9) / 2, -0.14, 0.135, h - base + 1, 0.13, steel)
        b.cyl(x, base + 0.55, -0.14, 0.18, 1.79, charcoal, 0.18, null, 6)
        b.cyl(x, base + 1.15, -0.14, 0.185, 0.27, amber, 0.185, null, 6)
      }
      b.box(0, h, 0, w, 2.52, 0.17, charcoal)
      b.box(0, h, 0.097, w - 0.11, 2.4, 0.03, trim)
      b.box(0, h, 0.122, w - 0.23, 2.28, 0.03, charcoal)
      b.box(0, h + 1.29, -0.01, w + 0.04, 0.086, 0.26, snow)
      for (let j = 0; j < count; j++) {
        const x = (j - (count - 1) * 0.5) * 1.83
        b.patch(
          1,
          2,
          (u, v) => [x + dir * (0.425 - 1.7 * abs(v - 0.5)) + (u - 0.5) * 0.81, h + (v - 0.5) * 2.02, face],
          amber,
        )
      }
    })
  }
}

export function wayfinding(b, c, night, fog) {
  if (c.fork) wayfinding(b, c.fork.loop, night, fog)
  if (c.settings?.expedition) summitPennants(b, c, directions(c), night, fog)
  else turnBoards(b, c, night, fog)
  if (!c.park) return
  const ground = c.ground ?? c.height
  // Dashed blue dye lines converge on the centre of the physical takeoff.
  const dye = night ? [0.014, 0.29, 0.62, 29] : [0.013, 0.27, 0.68, 8]
  for (const j of c.jumps) {
    if (j.roller) continue
    if (c.branch && (j.s < c.branch.from || j.s >= c.branch.to)) continue
    for (const k of [-1, 1]) {
      for (let d = 0; d < 3; d++) {
        b.patch(
          1,
          14,
          (u, v) => {
            const back = 1 + 9 * d + 6 * (1 - v)
            const side = k * (0.43 * j.radius + 0.089 * back) + (u - 0.5) * 0.37
            const e = (j.e ?? j.x) + side * (j.cos ?? 1) - back * (j.sin ?? 0)
            const n = (j.n ?? j.s) - side * (j.sin ?? 0) - back * (j.cos ?? 1)
            return [e, ground(e, n) + 0.071, -n]
          },
          dye,
        )
      }
    }
  }
}
