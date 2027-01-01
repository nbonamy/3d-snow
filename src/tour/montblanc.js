import { BufferGeometry, Float32BufferAttribute } from 'three'
import { zone } from '../courses.js'

export const montblanc = {
  id: 'montblanc',
  name: 'Mont Blanc',
  resort: 'Chamonix',
  country: 'France',
  expedition: true,
  ridgeFloor: 1500,
  finish: 10208,
  hint: 'Drop down the north face, thread the séracs and carry speed across the Bossons.',
  signs: [
    [0, 'Face nord', 'black'],
    [960, 'Rochers Foudroyés', 'black'],
    [1470, 'Grand Plateau', 'red'],
    [2395, 'Grandes Montées', 'black'],
    [2860, 'Petit Plateau', 'red'],
    [3250, 'Petites Montées', 'black'],
    [4120, 'Pic Wilson', 'black'],
    [4620, 'Grands Mulets', 'black'],
    [5160, 'La Jonction', 'black'],
    [5770, 'Glacier des Bossons', 'red'],
    [6330, 'Plan Glacier', 'red'],
    [7150, 'Pierre à l’Échelle', 'red'],
    [7880, 'Les Glaciers', 'black'],
    [8220, 'Piste des Glaciers', 'black'],
    [9250, 'La Para', 'black'],
  ],
  finishName: 'Chamonix',
  groomedRuns: [],
  powder: 0.21,
  limit: 36,
  // Wind-packed snow on the Grand Plateau and the crossing below the Midi.
  drag: (h) => 0.00282 - 0.00189 * zone(h, 2420, 2730, 52) - 0.00115 * zone(h, 3910, 4020, 44),
  shoulders: [
    [0, 205, 9],
    [205, 720, 22],
    [720, 1210, 13],
    [1340, 1690, 49],
    [2180, 2390, 28],
    [2390, 2860, 19],
    [3100, 3450, 17],
    [3560, 3950, 34],
    [4210, 4390, 24],
    [4390, 4950, 13],
    [4950, 5220, 24],
    [5220, 5880, 12],
    [5880, 6260, 20],
    [6410, 6960, 10],
    [6960, 7950, 4],
    [7950, 8120, 6],
    [8240, 8880, 14],
    [9140, 10208, 7],
  ],
  cuts: [
    [258, 380, 496, -22],
    [1210, 1320, 1435, -24],
    [1885, 2035, 2145, 34],
    [3030, 3150, 3250, -21],
    [3890, 4025, 4185, 24],
    [4925, 5080, 5195, 22],
    [6200, 6405, 6590, -29],
    [8900, 9010, 9120, -17],
  ],
  crags: [
    [340, 475, 1, 8, 24],
    [945, 1100, 1, 9, 20],
    [1390, 1620, 1, 14, 37],
    [2090, 2210, -1, 7, 42, true],
    [3550, 3770, 1, 10, 9],
    [4170, 4420, 1, 13, 35],
    [4500, 4600, -1, 6, 12, true],
    [6850, 7020, 1, 11, 14],
    [8090, 8320, -1, 9, 15],
    [8370, 8460, 1, 6],
    [8650, 8810, -1, 7, 8],
    [8990, 9145, -1, 6, 11],
    [9590, 9695, 1, 4, 8],
  ],
  // Shorter swings down the headwalls. Leave a wider line across the plateaux.
  gateSpan: (s) =>
    3.25 + 0.52 * Math.cos(s / 79) +
    1.65 * zone(s, 1530, 2230, 220) +
    1.2 * zone(s, 2740, 2950, 95) +
    1.46 * zone(s, 5840, 7540, 310) -
    0.65 * zone(s, 4730, 5360, 135),
  // Open on the centre of the north face and follow the fall line
  // through the blind rolls above Wilson and La Para.
  gateOffsets: {
    77: 0, 759: 1, 801: -1,
    3000: -1, 3045: 1, 3089: -2,
    3723: -1, 3779: 0, 3820: 1, 3871: 2,
    4083: 2, 4144: 0, 4188: 0, 4234: -2,
    8396: -1, 8453: 1, 8514: -1,
    9086: 0, 9130: 0, 10170: 0,
  },
  // Long, clean runouts below the lips. The steepest rolls stay natural.
  park: [
    [70, -0.22, 2.45],
    [255, 0, 2.4],
    [895, 0.12, 2.4],
    [1240, -0.12, 2.9],
    [1540, 0.12, 3.3],
    [1685, -0.15, 3.8],
    [1880, 0.05, 4.4],
    [2135, -0.1, 3.6],
    [2325, 0.2, 4.3],
    [2565, 0.12, 2.45],
    [2875, -0.12, 3.3],
    [3030, 0.12, 3.3],
    [3280, -0.12, 2.8],
    [3560, 0.12, 2.8],
    [3875, 0.21, 2.6],
    [4205, -0.12, 4.2],
    [4445, 0.12, 2.45],
    [4635, 0, 4.1],
    [4915, 0, 2.45],
    [5130, 0, 2.8],
    [5460, -0.12, 4.1],
    [5685, 0.14, 3.5],
    [5915, -0.04, 4.5],
    [6065, 0.02, 3.6],
    [6215, 0.17, 4.5],
    [6535, -0.03, 4.3],
    [6730, 0.11, 4.4],
    [7030, -0.15, 4.2],
    [7175, 0.17, 4.4],
    [7370, -0.18, 4.5],
    [7615, 0.18, 4.6],
    [7915, 0, 2.8],
    [8145, -0.12, 2.8],
    [8515, -0.21, 2.4],
    [8810, -0.21, 2.6],
    [9255, 0, 2.8],
    [9460, -0.21, 2.45],
    [9690, 0.12, 2.6],
    [9900, -0.12, 2.45],
  ],
}

const granite = [0.19, 0.18, 0.18, 31]
const zinc = [0.52, 0.58, 0.62, 9]
const dark = [0.048, 0.059, 0.079, 8]
const snow = [0.89, 0.94, 1.07, 23]
const red = [0.87, 0.043, 0.017, 8]
const iron = [0.29, 0.1, 0.05, 8]
const stone = [0.45, 0.39, 0.32, 31]
const glass = [0.032, 0.089, 0.14, 9]
const lamp = [1.71, 0.83, 0.26, 29]
const { cos, sin, PI } = Math

function mesh(b, positions, colours, indices) {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setIndex(indices)
  b.emit(g, snow)
  g.attributes.pigment.array.set(colours)
}

// Broken shelves run across the glacier. Each slab carries the same
// fracture up its face, through bands of blue ice and into its snow lip.
function glacier(b, c) {
  const positions = [], colours = [], indices = []
  let seed = 3051
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const outline = [[1, -0.5], [0.79, 0.75], [-0.28, 1], [-1, 0.32], [-0.89, -0.8], [0.41, -1]]
  const ice = [
    [-1.9, 1.08, 0], [0.03, 1.03, 0.34], [0.26, 0.96, 0.72], [0.38, 0.8, 0.29],
    [0.42, 0.88, 0.79], [0.76, 0.68, 1], [0.82, 0.64], [0.93, 0.44], [1, 0],
  ]
  const rock = [
    [-2, 1.07, 0], [0.12, 1, 0.5], [0.44, 0.89, 0.62], [0.48, 0.8, 0.11],
    [0.53, 0.86, 0.33], [0.85, 0.73, 0.97], [0.94, 0.59, 0.75], [1, 0, 0.87],
  ]
  function slab(e, n, y, w, d, h, angle, layers) {
    const lean = random() * 1.23 - 0.57
    const slope = random() - 0.5
    const corners = outline.map(([x, z]) => [x * (0.54 + random() * 0.59), z, 0.46 * random()])
    const tone = 0.87 + 0.31 * random()
    // Separate normals on either side of the vertical cracks.
    for (let i = 0; i < corners.length; i++) {
      const shade = tone * (0.57 + random() * 0.53)
      const edge = [corners[i], corners[(i + 1) % corners.length]]
      for (const [level, scale, light] of layers) {
        const k = positions.length / 3
        const t = shade * (light ?? 1)
        for (const [x, z, dip] of edge) {
          const reach = scale * (1 + 0.16 * sin(dip * 25 + level * 9))
          const u = w * (x * reach + lean * Math.max(0, level))
          const v = d * (z * reach + slope * Math.max(0, level))
          const top = y + h * (level + scale * (z * slope - dip + 0.13))
          positions.push(e + u * cos(angle) + v * sin(angle), top, -n + u * sin(angle) - v * cos(angle))
          if (light == null) colours.push(...snow)
          else if (layers === ice) colours.push(0.09 + 0.55 * t, 0.27 + 0.52 * t, 0.48 + 0.45 * t, 24)
          else colours.push(0.06 + 0.35 * t, 0.058 + 0.33 * t, 0.067 + 0.31 * t, 31)
        }
        if (level > 0) indices.push(k - 2, k - 1, k)
        if (level > 0 && scale) indices.push(k, k - 1, k + 1)
      }
    }
  }

  // Station, side, scale and direction of the break. The deepest fields
  // split around La Jonction and break up again across the Bossons.
  for (const [s, side, size, dip, count] of [
    [282, 1, 10, 0.6, 6], [376, -1, 8, 0.18, 5], [581, -1, 15, -0.45, 6],
    [686, 1, 12, 0.35, 7], [858, -1, 16, -0.77, 9], [1160, 1, 18, 0.57, 8],
    [1370, -1, 17, -0.42, 8], [1860, 1, 12, 0.26, 6], [2260, -1, 14, -0.42, 7],
    [2450, 1, 15, 0.7, 9], [2535, -1, 11, -0.93, 6], [2620, 1, 19, 0.2, 9],
    [2860, -1, 14, -0.41, 7], [3130, 1, 11, 0.71, 5], [3330, -1, 14, -0.85, 7],
    [3680, 1, 12, 0.25, 6], [3900, -1, 17, -0.9, 9], [4160, -1, 13, -0.37, 7],
    [4555, 1, 12, -0.45, 5], [4905, -1, 14, -0.45, 7], [5040, 1, 19, 0.6, 8],
    [5170, -1, 15, -0.17, 7], [5290, 1, 17, 0.91, 8], [5370, -1, 15, -0.82, 8],
    [5425, 1, 13, 0.2, 7], [5500, -1, 20, -0.65, 9], [5520, 1, 17, 0.88, 8],
    [5660, -1, 12, -0.37, 7], [5735, 1, 20, 0.81, 9], [5790, -1, 16, -0.55, 9],
    [5900, 1, 15, 0.27, 8], [6020, -1, 18, -0.94, 7], [6110, 1, 13, 0.17, 6],
    [6220, -1, 11, -0.61, 8], [6490, 1, 15, -0.23, 8], [6665, -1, 11, -0.3, 5],
  ]) {
    const x = c.centre(s) + side * (c.width(s, side) + 1.55 * size + 5)
    const p = c.world(x, s)
    const angle = p.axis + dip
    for (let i = 0; i < count; i++) {
      const along = side * size * 0.93 * i
      const v = size * (random() - 0.5) * 1.49
      const e = p.e + along * cos(angle) + v * sin(angle)
      const n = p.n - along * sin(angle) + v * cos(angle)
      const r = size * (0.54 + 0.46 * random())
      const at = c.locate(e, n)
      const dx = at.x - c.centre(at.s)
      if (Math.abs(dx) < c.width(at.s, Math.sign(dx)) + r * 1.67 + 2) continue
      const h = size * (0.42 + random() * 1.27)
      slab(e, n, c.ground(e, n), r, r * 0.86, h, angle + random() * 0.61, ice)
      for (const k of [-1, 1]) {
        const a = e + k * r * sin(angle), f = n + k * r * cos(angle)
        slab(a, f, c.ground(a, f), r * 0.7, r * 0.53, h * (0.25 + 0.58 * random()), angle - random(), ice)
      }
    }
  }

  // Exposed granite of the Grands Mulets island and the broken eastern
  // wall of the high traverse under the Aiguille du Midi.
  const [e, n] = c.terrain.landmarks.grandsMulets
  for (let i = -4; i <= 5; i++) {
    const x = e + 2.4 * i, z = n + 4.7 * i
    const h = 3047 - Math.abs(i * 1.5)
    slab(x, z, h - 19, 16, 16 + random() * 9, 19, 0.82 + random() * 0.53, rock)
  }
  // Snow-covered ledges along the foot of the Grands Mulets spur.
  const ledge = [[-1.6, 1, 0.1], [0.42, 0.91, 0.43], [0.72, 0.83, 0.7], [0.79, 0.85], [1, 0]]
  for (let i = 0; i < 36; i++) {
    const along = random() * 48 - 36
    const across = 12 + random() * 15
    const x = e + 0.48 * along - 0.88 * across, z = n + 0.88 * along + 0.48 * across
    const r = 2.4 + random() * 4.1
    slab(x, z, c.ground(x, z), r, r * 0.85, 1.65 * r, random() * 0.7, ledge)
  }

  // Follow the bank in cross sections. Vary the overhang and the depth
  // of the ledges along the slope, closing both ends beneath the snow.
  const face = [
    [0, -1.6], [1, 1.5], [4, 3.2], [6, 4.7], [10, 4.2],
    [12, 7.5], [16, 5], [24, 6], [34, 2], [42, -4],
  ]
  const stride = face.length
  function bank(start, end) {
    for (let s = start; s <= end; s += 1.8 + random() * 3.4) {
      const toe = c.centre(s) + c.width(s, 1) + 2.1
      const relief = 0.83 + 0.34 * sin(s * 0.16) + 0.19 * sin(s * 0.53) + 0.49 * random()
      const fade = Math.max(0, 1 - Math.min(s - start, end - s) / 30)
      for (const [j, [d, height]] of face.entries()) {
        const x = toe + d * (1.2 + 0.16 * sin(0.13 * s)) + random() * 1.9
        const { e, n } = c.world(x, s)
        const y = c.ground(e, n) + height * relief + 1.65 * (random() - 0.5) - 22 * fade
        const k = positions.length / 3
        positions.push(e, y, -n)
        const tone = (0.21 + 0.42 * random()) * (1 + 0.6 * sin(s * 0.5 + j))
        const cap = j < 3 || j === 8 || (j === 4 && relief < 0.86)
        if (cap) colours.push(...snow)
        else colours.push(tone, tone * 0.99, tone * 1.04, 23)
        if (s > start && j) indices.push(k - stride - 1, k - stride, k - 1, k - stride, k, k - 1)
      }
    }
  }
  bank(6390, 6845)
  bank(6970, 7980)

  // Snow caps break across the steeper bands of granite.
  for (const [s, r] of [
    [7113, 5], [7198, 8], [7220, 9], [7270, 7], [7350, 6],
    [7446, 8], [7453, 11], [7490, 7], [7530, 10], [7564, 8],
    [7619, 6], [7688, 9], [7772, 8], [7793, 6], [7923, 6],
  ]) {
    const { e, n, axis } = c.world(c.centre(s) + c.width(s, 1) + r * 2.2, s)
    slab(e, n, c.ground(e, n) - 1, r, r * 1.21, r * 1.48, axis + random(), rock)
    for (let i = 0; i < 9; i++) {
      const t = s + r * (random() - 0.5) * 2.7
      const w = r * (0.18 + 0.47 * random())
      const x = c.centre(t) + c.width(t, 1) + w * 2.1 + 2 + r * random()
      const a = c.world(x, t)
      slab(a.e, a.n, c.ground(a.e, a.n), w, 1.3 * w, w * (0.96 + 1.28 * random()), axis + random(), rock)
    }
  }

  // Crevasse lips taper towards the player. The dark slot and the blue
  // far wall both sit outside the last reachable strip of powder.
  const shadow = [0.005, 0.038, 0.101, 8]
  const blue = [0.09, 0.38, 0.59, 24]
  const slit = [
    [-7, -1.3, snow], [-2.7, 1.2, snow], [-1.9, 0.8, blue], [-1.7, 0.2, shadow],
    [1.5, 0.23, shadow], [2, 2.4, blue], [1.55, 3.1, snow], [4, 3.9, snow], [12, -1.9, snow],
  ]
  for (const [start, side, skew] of [
    [340, 1, -0.5], [440, -1, 0.85], [730, 1, 0.4], [955, -1, 0.7],
    [1040, 1, 0.2], [1770, -1, -0.6], [2210, 1, 0.36], [2410, -1, 0.3],
    [2500, 1, -0.49], [2720, -1, 0.58], [3350, 1, -0.19], [4080, 1, 0.52],
    [4985, 1, -0.7], [5065, -1, 0.36], [5200, 1, -0.38], [5330, -1, 0.71],
    [5430, -1, 0.54], [5460, 1, 0.47], [5610, -1, -0.42], [5635, 1, 0.39],
    [5765, -1, -0.7], [5830, 1, 0.63], [5890, -1, -0.16], [6140, -1, 0.83],
  ]) {
    const section = side === 1 ? slit : [...slit].reverse()
    const size = 0.7 + 0.92 * random()
    for (let i = 0; i <= 18; i++) {
      const taper = Math.min(1, i / 5, (18 - i) / 4)
      const d = 2.4 * i + 4
      const width = (0.66 + 0.42 * random()) * size * taper
      const at = start + skew * d + 2.4 * sin(0.38 * i + start) + random() * 1.6
      for (const [j, [offset, rise, tint]] of section.entries()) {
        const s = at + offset * (0.14 + width)
        const x = c.centre(s) + side * (c.width(s, side) + d)
        const { e, n } = c.world(x, s)
        const k = positions.length / 3
        positions.push(e, c.ground(e, n) + rise * width + 0.31 - 1.3 * (1 - taper), -n)
        colours.push(...tint)
        if (i && j) {
          const a = k - section.length
          indices.push(a - 1, k - 1, a, a, k - 1, k)
        }
      }
    }
  }
  mesh(b, positions, colours, indices)
}

// Distant roofs in the Chamonix valley. One short strip per oriented
// building footprint keeps the irregular street pattern in a single mesh.
function valley(b, c, night) {
  const positions = [], colours = [], indices = []
  for (const [e, n, width, depth, h, angle] of c.terrain.landmarks.town) {
    const y = c.ground(e, n)
    const k = positions.length / 3
    const d = depth / 2
    const facade = night && sin(e + n) > -0.15 ? lamp : dark
    for (const [z, level, colour] of [
      [-d, -6, granite], [-d, h - 1, facade], [-d - 0.5, h, snow],
      [0, h + Math.min(3, d * 0.31), snow], [d + 0.5, h, snow], [d, h - 1, facade], [d, -6, granite],
    ]) {
      const i = positions.length / 3
      for (const x of [-width / 2, width / 2]) {
        positions.push(e + x * cos(angle) + z * sin(angle), y + level, -n - x * sin(angle) + z * cos(angle))
        colours.push(...colour)
      }
      if (i > k) indices.push(i - 2, i, i - 1, i - 1, i, i + 1)
    }
    indices.push(k, k + 12, k + 2, k + 2, k + 12, k + 10, k + 2, k + 10, k + 6)
    indices.push(k + 1, k + 3, k + 13, k + 3, k + 11, k + 13, k + 3, k + 7, k + 11)
  }
  mesh(b, positions, colours, indices)
}

// The rock island carries a flat, prefabricated metal hut on a stone plinth.
// Its south end and long west elevation face riders leaving Pic Wilson.
function grandsMulets(b, night) {
  const pane = night ? lamp : glass
  b.box(0, -6, 0, 20.7, 18, 8.6, granite)
  b.box(0, 3.2, 0, 21.3, 0.52, 8.9, dark)
  b.box(0, 6, 0, 20.6, 5.2, 8.2, zinc)
  b.box(0, 8.65, 0, 21.3, 0.4, 8.8, dark)
  b.box(0, 9, 0, 21.52, 0.58, 9.02, snow)
  for (const k of [-1, 1]) {
    for (let i = -7; i <= 7; i++) b.box(i * 1.36, 5.95, k * 4.12, 0.045, 5.22, 0.065, dark)
    for (let i = -3; i <= 3; i++) {
      const x = 2.72 * i - 0.68
      b.box(x, 6.72, k * 4.16, 1.08, 1.73, 0.14, dark)
      b.box(x, 6.72, k * 4.25, 0.87, 1.52, 0.09, pane)
      b.box(x, 5.88, k * 4.31, 1.19, 0.11, 0.34, snow)
    }
    for (let i = -2; i <= 2; i++) b.box(k * 10.36, 6.64, i * 1.41, 0.18, 1.42, 0.7, pane)
  }
  b.box(-10.4, 4.54, 2.52, 0.24, 2.35, 1.43, red)
  b.box(-11.64, 3, 0, 3.4, 0.55, 8.3, zinc)
  b.box(-11.64, 3.3, 0, 3.55, 0.24, 8.48, snow)
  for (let i = -2; i <= 2; i++) b.box(-13.25, 3.9, i * 2, 0.08, 1.24, 0.08, dark)
  for (const y of [3.88, 4.49]) b.box(-13.25, y, 0, 0.08, 0.075, 8.2, dark)
  b.rod([6, 8, 2], [6, 15, 2], 0.11, dark, 0.06, 5)
  b.box(6, 14.15, 2, 2.8, 0.1, 0.1, dark)
}

// The modern cable car ends on the north pinnacle. The upper terrace
// and the striped antenna occupy the separate, higher central pinnacle.
function midi(b, night) {
  b.cyl(0, -3, 0, 12, 14, granite, 9.5, null, 8)
  b.cyl(0, 5, 0, 10.1, 2.5, night ? lamp : glass, 10.8, null, 12)
  b.cyl(0, 6.7, 0, 11.6, 1.4, zinc, 11.6, null, 12)
  b.cyl(0, 9.2, 0, 6.4, 4.1, dark, 6.4, null, 9)
  b.cyl(0, 11.6, 0, 7.3, 0.95, snow, 7.3, null, 9)
  for (let i = 0; i < 7; i++) {
    const r = 2.73 - i * 0.33
    b.cyl(0, 15 + i * 6, 0, r, 6.1, i % 2 ? snow : red, r - 0.31, null, 8)
  }
  b.oval(0, 54, 0, 0.97, 1.05, 0.97, night ? [2, 0.055, 0.01, 29] : red, null, 7)
  b.box(-47, -47, -66, 27, 24, 21, stone)
  b.box(-47, -35, -66, 28, 1.4, 22, snow)
  // The footbridge into the central rock, seen in silhouette from the glacier.
  for (const y of [-38, -35]) b.rod([-43, y, -59], [-6, y, -9], 0.65, zinc, 0.65, 4)
  for (let i = 0; i < 11; i++)
    b.box(-43 + i * 3.7, -36.5, -59 + i * 5, 0.33, 3.12, 0.33, dark)
}

// The original line up from Les Pélerins is disused. Keep its transfer
// halls, stonework and exposed riveted frames separate from the live lift.
function hall(b, length, roof, carriage) {
  const end = length / 2
  b.box(0, -5, 0, length, 15, 11.8, stone)
  for (const side of [-1, 1]) {
    const z = side * 5.52
    b.box(0, 3.37, z, length, 2.2, 0.76, stone)
    b.box(0, 10.61, z, length, 0.93, 0.79, stone)
    for (let i = 0; i <= 5; i++) {
      const x = (length - 1) * (i / 5 - 0.5)
      b.box(x, 7.2, z, 0.93, 6.45, 0.84, stone)
      b.box(x, 10, z, 1.43, 0.55, 1.05, stone)
      b.box(x, 11.2, 0, 0.24, 0.28, 11.92, iron)
      b.rod([x, 7.6, z], [x, 11.3, 0], 0.14, iron, 0.14, 4)
    }
    b.box(0, 11.4, z, length, 0.39, 1.02, snow)
    if (roof) {
      b.box(0, 12.77, side * 3, length + 1.5, 0.4, 7.26, dark, 0, [side * 0.49, 0, 0])
      b.box(0, 13.14, side * 3, length + 1.62, 0.5, 7.39, snow, 0, [side * 0.49, 0, 0])
    }
  }
  for (const x of [-end, end]) {
    b.box(x, 10.45, 0, 0.78, 1.4, 11.76, stone)
    if (roof) {
      b.box(x, 11.97, 0, 0.71, 1.72, 8.1, stone)
      b.box(x, 13.42, 0, 0.71, 1.28, 3.78, stone)
    }
    for (const z of [-3.34, 3.34]) {
      b.box(x, 6.28, z, 0.26, 8, 0.27, iron)
      b.rod([x, 3, z], [x, 9.96, -z], 0.105, iron, 0.105, 4)
    }
  }
  // An old cabin suspended inside the upper station.
  if (carriage) {
    b.box(-3, 4.9, 0, 4.42, 2.7, 2.84, iron)
    b.box(-3, 5.66, 0, 4.49, 1.13, 2.9, glass)
    b.box(-3, 6.33, 0, 4.72, 0.25, 3.1, zinc)
    for (const x of [-4.7, -1.3]) b.rod([x, 6.39, 0], [-3, 9.8, 0], 0.1, dark)
  }
}

function windingGear(b) {
  b.box(0, -2.35, 0, 9.87, 7.32, 8.9, stone)
  for (const x of [-4.34, 4.34]) {
    for (const side of [-1, 1]) {
      b.rod([x, 0, side * 4], [x, 10, side * 3], 0.23, iron, 0.17, 4)
      b.rod([x, 2, side * 3.8], [x, 9.7, -side * 3], 0.137, iron, 0.137, 4)
    }
    b.box(x, 9.9, 0, 0.64, 0.62, 7.53, iron)
  }
  for (const side of [-1, 1]) b.box(0, 9.9, side * 3, 9, 0.63, 0.57, iron)
  b.ring(0, 6.05, 0, 3.4, 0.33, iron, [0, 0, 0], 18)
  for (let i = 0; i < 4; i++) b.box(0, 6.05, 0, 6.5, 0.21, 0.25, dark, 0, [0, 0, i * PI / 4])
  b.rod([0, 6.05, -4], [0, 6.05, 4], 0.61, iron)
}

function trestle(b) {
  for (const side of [-1, 1]) {
    for (const front of [-1, 1]) {
      b.box(side * 3, -0.75, front * 3, 1.73, 4.5, 1.73, granite)
      b.rod([side * 3, 0, front * 3], [side * 1.5, 22, front * 1.5], 0.19, iron, 0.14, 4)
    }
    for (let i = 0; i < 4; i++) {
      const r = 3 - i * 0.375, t = r - 0.375, h = i * 5.5
      b.rod([r, h, side * r], [-t, h + 5.5, side * t], 0.11, iron, 0.11, 4)
      b.rod([side * r, h, r], [side * t, h + 5.5, -t], 0.11, iron, 0.11, 4)
      b.box(0, h + 5.5, side * t, 2 * t, 0.22, 0.17, dark)
    }
    b.box(side * 1.5, 22.1, 0, 0.5, 0.65, 12.4, iron)
    b.box(side * 1.5, 22.54, 0, 0.65, 0.23, 12.53, snow)
  }
}

export function landmarks(b, c, panel, night) {
  glacier(b, c)
  valley(b, c, night)
  const site = (name, angle, draw) => {
    const [e, n] = c.terrain.landmarks[name]
    b.group(e, c.ground(e, n), -n, angle, draw)
  }
  site('grandsMulets', 1.07, () => grandsMulets(b, night))
  site('midi', 0, () => midi(b, night))
  site('cosmiques', 0.46, () => {
    b.box(0, -5.3, 0, 18, 19, 13, granite)
    b.box(0, 6.14, 0, 19.2, 4.2, 13.53, iron)
    b.box(0, 6.63, -6.86, 17.4, 1.56, 0.22, night ? lamp : glass)
    b.box(0, 8.64, 0, 20.25, 1.25, 14.37, snow)
  })
  site('glaciers', -0.98, () => hall(b, 29, true, true))
  site('oldMachinery', -0.98, () => windingGear(b))
  for (const [e, n] of [[127, 6997], [670, 6198]])
    b.group(e, c.ground(e, n), -n, -0.98, () => trestle(b))
  site('laPara', -0.96, () => {
    hall(b, 19, false, false)
    b.group(0, 0, -12, 0, () => hall(b, 17, true, false))
    b.group(-1, -3, 10, 0, () => windingGear(b))
  })
  // The emergency shelter and Vallot's observatory are separate buildings.
  site('vallot', 0.52, () => {
    b.box(0, -2, 0, 7.3, 6, 6.3, dark)
    b.box(0, 2.75, 0, 9.1, 3.6, 7, zinc)
    b.box(0, 4.66, 0, 9.34, 0.48, 7.37, snow)
    b.box(0, 2.1, 3.58, 1.32, 2.22, 0.27, red)
    for (const x of [-3.1, -1.6, 1.6, 3.1]) b.box(x, 3.07, 3.54, 0.84, 0.88, 0.15, dark)
  })
  site('observatoire', -0.07, () => {
    b.box(0, 0, 0, 8, 9.7, 7.5, dark)
    b.box(0, 5, 0, 8.36, 0.52, 7.73, snow)
    b.cyl(-1, 5.65, 0, 1.91, 1.62, zinc, 1.91, null, 9)
    b.oval(-1, 6.36, 0, 1.94, 1.65, 1.94, zinc, null, 9)
    b.rod([3, 4.8, 2], [3, 11, 2], 0.11, dark, 0.074, 5)
  })
}
