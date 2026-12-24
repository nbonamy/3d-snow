import { BufferGeometry, Float32BufferAttribute } from 'three'
import { railX, railTop } from '@nbonamy/3d-engine-snow/rails.js'

const { sin, PI, abs } = Math
const ink = [0.015, 0.031, 0.069, 8]
const steel = [0.36, 0.43, 0.5, 9]
const enamel = [0.83, 0.91, 1, 8]
const orange = [1.32, 0.105, 0.008, 8]
const pool = [0.006, 0.45, 0.74, 8]
const dye = [0.009, 0.252, 0.605, 8]
const sides = [-1, 1]

// One atlas for the deck graphics, rippling flags and stadium panels.
// Keep the type in the same family as the game and use the rider's orange.
export function parkSigns() {
  const c = document.createElement('canvas')
  c.width = 1024
  const rows = ['ALPENGLOW', 'SNOW PARK', 'BIG AIR', 'FINISH', 'JUMP']
  c.height = rows.length * 128
  const g = c.getContext('2d')
  for (const [i, text] of rows.entries()) {
    const dark = text === 'ALPENGLOW' || text === 'FINISH'
    const accent = text === 'BIG AIR' ? '#00aec5' : '#ff4a14'
    g.save()
    g.translate(0, i * 128)
    g.fillStyle = dark ? '#09213c' : accent
    g.fillRect(0, 0, c.width, 128)
    g.fillStyle = dark ? '#ff5624' : '#09213c'
    g.transform(1, 0, -0.46, 1, 0, 0)
    for (const x of [44, 104, 164, 902, 962, 1022]) g.fillRect(x, 0, 37, 128)
    g.restore()
    g.fillStyle = '#fff'
    g.font = 'italic 800 125px "Barlow Condensed", sans-serif'
    g.textAlign = 'center'
    g.fillText(text, 512, 105 + i * 128, 660)
  }
  // U runs along the lettering, V up its face. A caller can wrap the
  // same sign around a corner, stand it on end or give the cloth a billow.
  function panel(b, name, at, divisions = 1) {
    const row = rows.indexOf(name)
    const p = [],
      uv = [],
      idx = []
    for (let i = 0; i <= divisions; i++) {
      const u = i / divisions
      for (const v of [0, 1]) {
        p.push(...at(u, v))
        uv.push(0.006 + u * 0.988, 1 - (row + 0.974 - v * 0.948) / rows.length)
      }
      const k = i * 2
      if (i) idx.push(k - 2, k, k - 1, k - 1, k, k + 1)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(p, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    geometry.setIndex(idx)
    b.emit(geometry, [1.21, 1.21, 1.21, 30])
  }
  return { texture: c.toDataURL(), panel }
}

function feature(b, course, panel, rail) {
  const { kind, width, length } = rail
  const box = kind === 'box'
  const color = box ? orange : pool
  const at = (u, dx, dy) => {
    const s = rail.s + u * length
    return [railX(rail, s) + dx, railTop(rail, s) + dy, -s]
  }
  const spans = kind === 'rainbow' ? 28 : kind === 'kink' ? 24 : 1
  const lip = width * 0.5
  const depth = box ? 0.46 : 0.28
  // A low-friction deck edged with round coping. Narrow features use a
  // polished tube on a painted steel web, including over the two kinks.
  if (box) {
    b.patch(1, 1, (u, v) => at(v, (u - 0.5) * width, 0), [0.43, 0.57, 0.65, 8])
    panel(b, 'ALPENGLOW', (u, v) => at(0.17 + 0.66 * u, (0.5 - v) * width * 0.7, 0.006))
  } else {
    const points = Array.from({ length: spans + 1 }, (_, i) => at(i / spans, 0, -0.115))
    if (spans === 1) b.rod(...points, 0.12, steel, 0.12, 12)
    else b.tube(points, 0.12, steel, false, spans * 2)
  }
  for (const k of sides) {
    const side = box ? lip : 0.078
    b.patch(
      spans,
      1,
      (u, v) => at(k > 0 ? u : 1 - u, side * k, -depth + v * (depth - (box ? 0.03 : 0.16))),
      color,
    )
    if (box) {
      b.rod(at(0, k * lip, -0.033), at(1, k * lip, -0.033), 0.044, steel)
      b.patch(1, 1, (u, v) => at(v, k * (lip - 0.1) + (u - 0.5) * 0.084, 0.007), orange)
      for (let i = 0; i < 4; i++) {
        panel(b, 'SNOW PARK', (u, v) =>
          at((i + 0.25 + 0.5 * (k > 0 ? u : 1 - u)) / 4, k * (lip + 0.004), -0.4 + v * 0.31),
        )
      }
    }
    const end = k === 1 ? 0 : 1
    b.patch(1, 1, (u, v) => at(end, k * (u - 0.5) * width, -depth * (1 - v)), ink)
    if (box) b.rod(at(end, -lip, -0.03), at(end, lip, -0.03), 0.037, orange)
  }
  const legs = Math.ceil(length / 4.2)
  for (let i = 1; i <= legs; i++) {
    const [x, top, z] = at((i - 0.22) / legs, 0, -depth + 0.02)
    for (const side of box ? sides : [0]) {
      const px = x + side * (lip - 0.2)
      const y = course.height(px, -z) - 0.14
      if (top < y) continue
      b.box(px, (top + y) / 2, z, 0.14, top - y, 0.17, ink)
      b.box(px, y + 0.16, z, 0.29, 0.12, 0.45, steel)
      b.box(px, top - 0.07, z, 0.18, 0.13, 0.42, color)
    }
  }
  // Two short, converging marks make even a tube readable from uphill.
  for (const side of sides) {
    b.patch(
      1,
      12,
      (u, v) => {
        const s = rail.s - 6.5 + 6.3 * v
        const x = railX(rail, s) + side * (lip + 0.32 + (1 - v) * 0.7) + u * 0.115
        return [x, course.height(x, s) + 0.036, -s]
      },
      color,
    )
  }
}

function flag(b, panel, label, x, y, s, side, h) {
  b.cyl(x, y + h * 0.44, -s, 0.048, h * 1.17, ink, 0.031, null, 7)
  const w = h * 0.22
  panel(
    b,
    label,
    (u, v) => {
      const a = side > 0 ? 1 - v : v
      const t = side > 0 ? u : 1 - u
      const billow = sin(6 * t + x * 0.4)
      return [
        x + side * a * w * (0.85 + 0.15 * sin(PI * t)),
        y + h * (0.1 + 0.9 * t - a * 0.034),
        -s - w * a * (0.31 + 0.17 * billow),
      ]
    },
    9,
  )
  b.cyl(x, y + 0.28, -s, 0.093, 0.76, orange, 0.09, null, 8)
}

function jump(b, course, panel, j) {
  const { x, half, big, length } = j
  const edge = half - 0.09
  const paint = (x, s) => [x, course.height(x, s) + 0.042, -s]
  const stripe = big ? 0.34 : 0.19
  for (const side of sides) {
    const px = x + side * (half + 0.35)
    flag(b, panel, big ? 'BIG AIR' : 'JUMP', px, course.height(px, j.s), j.s, side, big ? 5.85 : 2.98)
    b.patch(1, 36, (u, v) => paint(x + side * edge + stripe * (u - 0.5), j.s - length * (1 - v)), dye)
    // Blue dye on the landing makes the fall line visible in flat light.
    for (let i = 0; i < (big ? 9 : 4); i++) {
      const s = j.s + (big ? 32 + 5.8 * i : 14 + i * 4.2)
      b.patch(1, 5, (u, v) => paint(x + side * (edge + 0.2 * i) + stripe * u, s + v * 2.5), dye)
    }
  }
  b.patch(32, 1, (u, v) => paint(x + (u - 0.5) * 2 * half, j.s - stripe * (1 - v)), dye)
  if (big) {
    for (let i = 0; i < 3; i++)
      b.patch(
        12,
        2,
        (u, v) => paint((u - 0.5) * 3.4, j.s - 17 + 1.7 * i - abs(u - 0.5) * 1.85 + v * 0.52),
        dye,
      )
  }
}

// A small two-way chairlift runs along the tree line. Each span sags
// between its towers, with the grips placed on the cable itself.
function lift(b, course) {
  const x = course.id === 'bigair' ? -26 : -31
  let previous
  for (let s = -18; s < course.finish + 110; s += 74) {
    const top = course.height(0, s) - (course.stadium.s === s ? course.stadium.rise : 0) + 17
    b.cyl(x, top - 10.1, -s, 0.41, 20.2, steel, 0.24, null, 8)
    b.box(x, top - 0.3, -s, 6.7, 0.32, 0.56, ink)
    for (const k of sides) {
      const px = x + k * 2.82
      b.box(px, top - 0.1, -s, 0.5, 0.44, 2.76, steel)
      b.rod([px, top - 0.36, -s], [x, top - 2.3, -s], 0.089, ink, 0.089, 6)
      if (!previous) continue
      const cable = (t) => [
        px,
        previous.top + (top - previous.top) * t - 8 * t * (1 - t),
        -previous.s - 74 * t,
      ]
      for (let i = 0; i < 6; i++) b.rod(cable(i / 6), cable((i + 1) / 6), 0.034, ink, 0.034, 4)
      for (let i = 0; i < 3; i++) {
        const [cx, y, z] = cable((0.52 + i + k * 0.24) / 3)
        b.box(cx, y - 0.85, z, 0.116, 1.77, 0.13, ink)
        b.box(cx, y - 1.7, z, 2.6, 0.09, 0.14, steel)
        b.box(cx, y - 3.19, z, 2.58, 0.23, 0.8, ink)
        b.box(cx, y - 2.76, z - 0.34 * k, 2.5, 0.79, 0.115, k > 0 ? ink : orange)
        for (const d of sides) b.box(cx + 1.24 * d, y - 2.46, z, 0.086, 1.53, 0.1, steel)
      }
    }
    previous = { s, top }
  }
}

function venue(b, course, panel, night) {
  const { finish, height, width, stadium } = course
  const beam = night ? [7, 5, 2.8, 29] : enamel
  for (const k of sides) {
    // Foam barriers follow the landing slope. Step back for the grandstand.
    for (let i = 0; i < 20; i++) {
      const s = stadium.s - 40 + i * 9
      const x = k * (width(s) + 0.38)
      const y = height(x, s)
      b.box(x, y + 0.56, -s, 0.32, 1.56, 9.46, ink, 0, [-0.32, 0, 0])
      panel(b, ['ALPENGLOW', 'BIG AIR', 'SNOW PARK'][i % 3], (u, v) => {
        const d = k * (0.5 - u) * 8.86
        return [x - k * 0.18, y + v * 1.31 - d * 0.331, -s - d]
      })
      if (i % 2 === 0) flag(b, panel, i % 4 ? 'BIG AIR' : 'SNOW PARK', x, y + 1.1, s, k, 5.2)
    }
    for (let i = 0; i < 4; i++) {
      const s = finish - 17 - i * 12
      const x = k * (width(s) + 5.8)
      const y = height(k * width(s), s)
      b.box(x, y + 0.6, -s, 8, 7.5, 11.84, ink)
      b.box(
        x - k * 2.77,
        y + 3.22,
        -s,
        2.62,
        1.67,
        11.96,
        night ? [2, 0.9, 0.22, 29] : [0.052, 0.126, 0.21, 9],
      )
      b.box(x, y + 4.38, -s, 9.93, 0.38, 12, steel)
      b.box(x, y + 4.65, -s, 10.04, 0.25, 12, enamel)
      for (let j = -2; j <= 2; j++) b.box(x - k * 4.16, y + 2.86, -s + j * 2.3, 0.18, 3.26, 0.19, ink)
      b.box(x - k * 4.56, y + 4.21, -s, 0.12, 0.12, 12, beam)
    }
  }
  const span = width(finish) + 0.8
  const y = height(0, finish)
  for (const k of sides) {
    b.box(span * k, y + 4, -finish, 1.25, 11, 1.12, ink)
    b.box(span * k, y + 3.42, -finish, 1.5, 6.1, 1.4, orange)
    for (let i = 1; i < 9; i++) {
      b.box(
        k * (span - i * 1.14),
        y + 8.01,
        -finish + 0.56,
        0.58,
        2.1,
        0.055,
        i % 2 ? orange : enamel,
        0,
        [0, 0, -0.4],
      )
    }
    b.box(k * (span - 4.8), y + 6.85, -finish, 9.7, 0.15, 0.26, beam)
  }
  b.box(0, y + 8, -finish, span * 2, 2.45, 1, ink)
  panel(b, 'FINISH', (u, v) => [(u - 0.5) * 15.1, y + 6.87 + v * 2.27, -finish + 0.54])
  b.patch(
    84,
    1,
    (u, v) => {
      const x = (u - 0.5) * 2 * width(finish)
      const s = finish + (v - 0.5) * 0.68
      return [x, height(x, s) + 0.035, -s]
    },
    orange,
  )
}

export function parkFeatures(b, course, panel, night) {
  for (const rail of course.rails) feature(b, course, panel, rail)
  for (const j of course.jumps) jump(b, course, panel, j)
  for (let s = 13, i = 0; s < course.stadium.s - 43; s += 23, i++) {
    for (const k of sides) {
      const x = course.centre(s) + k * (course.width(s) + 0.5)
      flag(b, panel, i % 2 ? 'ALPENGLOW' : 'SNOW PARK', x, course.height(x, s) - 0.34, s, k, 4.5)
    }
  }
  lift(b, course)
  venue(b, course, panel, night)
}
