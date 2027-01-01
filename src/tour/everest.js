import { BufferGeometry, Float32BufferAttribute } from 'three'
import { zone } from '../courses.js'
import { bunting, camp, flags } from './expedition.js'

export const everest = {
  id: 'everest',
  name: 'Everest',
  resort: 'Khumbu',
  country: 'Nepal',
  finish: 12504,
  hint: 'Drop off the ridge, tuck across the Western Cwm and weave through the Khumbu Icefall.',
  expedition: true,
  signs: [
    [0, 'Summit Ridge', 'black'],
    [224, 'South Summit', 'black'],
    [820, 'The Balcony', 'black'],
    [1030, 'Triangular Face', 'black'],
    [1780, 'South Col', 'red'],
    [1890, 'Camp IV', 'red'],
    [2420, 'Geneva Spur', 'black'],
    [2930, 'Yellow Band', 'black'],
    [3370, 'Camp III', 'black'],
    [3570, 'Lhotse Face', 'black'],
    [4800, 'Western Cwm', 'red'],
    [5840, 'Camp II', 'blue'],
    [6210, 'Valley of Silence', 'blue'],
    [8710, 'Camp I', 'red'],
    [9420, 'Khumbu Icefall', 'black'],
    [11740, 'Khumbu Glacier', 'red'],
    [12300, 'Base Camp', 'blue'],
  ],
  finishName: 'Base Camp',
  powder: 0.16,
  groomedRuns: [],
  limit: 34,
  // The gates are spaced in surface metres. Bring the turns in on the
  // faces where two successive gates can be just 30 m apart in plan.
  gateSpan: (s) =>
    3.35 + 0.6 * Math.cos(s / 115) +
    1.65 * zone(s, 1710, 2310, 180) +
    2.4 * zone(s, 5300, 9180, 450) +
    1.1 * zone(s, 9500, 11650, 180) +
    2.3 * zone(s, 11810, 12360, 170),
  // Carry one traverse across the Triangular Face and let the rider set
  // an edge before the Yellow Band and the glacier's tightest turns.
  gateOffsets: {
    554: 2.6, 595: -2.7, 648: 2.9, 711: -3,
    1167: -1.7, 1221: -1.7, 1284: -1.7,
    1492: 2, 1535: -1.9,
    3045: 1, 3089: -0.9, 3150: 0.8,
    6375: 3, 6434: -3, 6476: 3,
    8354: 3.5, 8396: -3.5,
    10069: -2.5, 10111: 2.5,
  },
  // Wind-packed snow carries speed on the col, across the Cwm and into camp.
  drag: (h) =>
    0.0031 -
    0.00155 * zone(h, 7830, 8010, 50) -
    0.00195 * zone(h, 5890, 6740, 105) -
    0.00265 * zone(h, 5270, 5495, 65),
  shoulders: [
    [0, 32, 1],
    [32, 275, 5],
    [275, 960, 8],
    [960, 1730, 7],
    [1730, 2410, 6],
    [2410, 4720, 10],
    [4720, 4980, 23],
    [4980, 5260, 8],
    [5260, 5810, 23],
    [5810, 6210, 8],
    [6210, 7980, 35],
    [7980, 8650, 21],
    [8650, 9410, 10],
    [9410, 11730, 7],
    [11730, 12504, 5],
  ],
  cuts: [
    [470, 574, 678, -8],
    [835, 940, 1055, 8],
    [3015, 3130, 3235, 10],
    [3625, 3750, 3885, 10],
    [4645, 4830, 5005, 23],
    [6285, 6480, 6665, 31],
    [7095, 7240, 7475, 35],
    [7465, 7650, 7755, -28],
    [9855, 9920, 9995, -7],
    [10485, 10570, 10695, -7],
  ],
  crags: [
    [114, 178, 1, 7],
    [184, 232, -1, 5],
    [310, 442, -1, 10, 4],
    [616, 730, 1, 6],
    [928, 1020, -1, 9, 3],
    [1180, 1320, 1, 13, 7],
    [1490, 1550, -1, 6],
    [2180, 2290, 1, 4],
    [2400, 2560, -1, 15, 5],
    [2480, 2650, 1, 9],
    [2750, 2890, -1, 11],
    [3240, 3340, 1, 7],
    [3550, 3630, -1, 8, 8, true],
    [3790, 4050, 1, 14, 7, true],
    [4310, 4500, -1, 12, 14, true],
    [4580, 4670, 1, 9, 5, true],
    [5850, 5970, 1, 6, 8],
    [6140, 6270, 1, 5, 5],
    [11990, 12100, 1, 6, 6],
    [12240, 12350, -1, 4, 8],
  ],
  // Leave the steepest rolls clear. The exposed takeoffs follow the ridge
  // and the longer, alternating lines start on the floor of the Cwm.
  park: [
    [105, 0, 2.6],
    [370, -0.22, 2.65],
    [715, 0.08, 3.2],
    [990, -0.11, 2.4],
    [1410, 0.1, 2.6],
    [1600, 0.1, 3.25],
    [1950, -0.18, 3.8],
    [2190, 0.14, 3.6],
    [2445, 0.07, 2.5],
    [2840, 0, 2.35],
    [3245, -0.09, 2.6],
    [3545, 0.1, 2.65],
    [3915, 0.03, 2.8],
    [4090, 0, 2.65],
    [4360, -0.1, 2.75],
    [4630, 0.17, 3.8],
    [4880, -0.18, 4.1],
    [5195, 0.14, 4.4],
    [5450, -0.16, 3.8],
    [5705, -0.2, 4.5],
    [5965, 0.23, 3.65],
    [6260, -0.19, 4.2],
    [6520, 0.19, 4.4],
    [6730, -0.22, 3.8],
    [6980, 0.2, 4.1],
    [7280, 0.15, 4.1],
    [7505, -0.19, 4.3],
    [7765, 0.21, 3.6],
    [7990, -0.18, 4.5],
    [8275, 0.17, 3.9],
    [8520, -0.16, 3.25],
    [8750, 0.18, 3.4],
    [9035, -0.19, 4.1],
    [9330, 0.13, 3.5],
    [9700, -0.1, 3.8],
    [10050, 0, 2.7],
    [10325, 0.14, 3.6],
    [10625, -0.15, 3.2],
    [10825, 0.07, 2.65],
    [11135, 0.15, 3.7],
    [11415, -0.1, 2.65],
    [11690, 0.12, 3.6],
    [11950, -0.15, 3.8],
    [12255, 0, 4.1],
  ],
}

const metal = [0.19, 0.23, 0.25, 9]
const snow = [0.85, 0.89, 0.97, 23]
const ice = [0.27, 0.59, 0.84, 24]

// Keep every anchor on the far side of the playable shoulder, even on bends.
function edge(c, s, side, gap) {
  const { e, n } = c.world(c.centre(s) + side * (c.width(s, side) + gap), s)
  return [e, c.ground(e, n), -n]
}

function summit(b, c) {
  const pole = (s, gap, height) => {
    const [x, y, z] = edge(c, s, 1, gap)
    const top = [x, y + height, z]
    b.rod([x, y - 0.75, z], top, 0.075, metal, 0.052, 6)
    return top
  }
  const [x, y, z] = pole(9, 2, 3.8)
  // A hank of fabric wrapped round the summit stake. Tie the strings to
  // separate pickets so they fan out down the wind-scoured ridge.
  for (let i = 0; i < 10; i++) {
    b.cyl(x, y - 0.15 - i * 0.125, z, 0.17, 0.18, flags[i % 5], 0.14, [0.22, i, 0.1], 6)
  }
  bunting(b, [x, y, z], pole(25, 2.1, 1.65), flags)
  bunting(b, [x, y - 0.48, z], pole(16, 6.8, 1.9), flags)
  bunting(b, [x, y - 0.92, z], pole(1, 1.8, 1.1), flags)
}

// Inspired by the expedition weather instruments on the Balcony. Brace
// the mast against the slope and put a cup anemometer on each boom.
function weatherStation(b, c) {
  const [x, y, z] = edge(c, 875, -1, 3.1)
  for (const [s, gap] of [[873, 2], [876, 1.5], [875, 5]]) {
    b.rod(edge(c, s, -1, gap), [x, y + 1.85, z], 0.065, metal)
  }
  b.group(x, y, z, -c.yaw(875), () => {
    b.cyl(0, 1.25, 0, 0.091, 3.25, metal, 0.063, null, 8)
    b.box(0, 1.48, 0.36, 1.24, 0.85, 0.09, [0.02, 0.068, 0.17, 9], 0, [-0.4, 0, 0])
    b.box(0, 2.64, 0, 2.65, 0.087, 0.11, metal)
    for (const k of [-1, 1]) {
      b.cyl(k * 1.24, 2.85, 0, 0.06, 0.48, metal)
      b.box(k * 1.24, 3.07, 0, 0.68, 0.04, 0.04, metal)
      for (const d of [-0.3, 0.3]) b.oval(k * 1.24 + d, 3.07, 0, 0.12, 0.12, 0.09, flags[2], null, 8)
    }
  })
}

// The Yellow Band cuts obliquely across the flank above Camp III. Carry
// the same fault lines through each layer of buff rock and windblown snow.
function yellowBand(b, c) {
  const bands = [
    [0, -3, 0], [1, 3, 0.38], [2, 4, 0.74], [1, 8, 1.16],
    [3, 8.5, 0.53], [2, 11, 0.88], [4, 15, 1.22], [8, 17, 0.56],
    [10, 17.6], [16, 15], [20, -3],
  ]
  for (let i = 1; i < bands.length; i++) {
    const tone = bands[i][2]
    b.patch(84, 1, (u, v) => {
      const s = 3064 + u * 124
      const [d, h] = bands[i - 1 + v]
      const gap = 36 - c.width(s, -1) + Math.max(0, s - 3094) * 0.52
      const taper = Math.sin(Math.PI * u) ** 0.48
      const fault = 1.8 * Math.sin(s * 0.16) + 0.74 * Math.cos(s * 0.51)
      const [x, ground, z] = edge(c, s, -1, gap + d + fault)
      const level = 7499 - 0.26 * (s - 3100) + fault * 0.6
      const y = h < 0 ? ground - 3 : ground - 2 + taper * (level + h - ground)
      return [x, y, z]
    }, tone ? [tone, tone * 0.64, tone * 0.31, 31] : snow)
  }
}

// A curled lip of wind slab over a blue undercut. The ridge falls away
// fast enough here that both the underside and the tips come into view.
function cornice(b, c, from, to, side) {
  const lip = [7, 0.3]
  function sweep(profile, mat) {
    b.patch(profile.length - 1, Math.ceil((to - from) / 2), (u, v) => {
      const s = from + (to - from) * (side > 0 ? v : 1 - v)
      const [d, h] = profile[Math.round(u * (profile.length - 1))]
      const taper = Math.sin(v * Math.PI) ** 0.46
      const wind = taper * (1 + 0.14 * Math.sin(s * 0.33) + 0.15 * Math.cos(s * 0.16))
      const [x, , z] = edge(c, s, side, 0.7 + d * wind)
      const y = edge(c, s, side, 0.7)[1]
      return [x, y + h * wind - (1 - taper), z]
    }, mat)
  }
  sweep([[0, -0.85], [1, 0.2], [4, 0.88], [6.3, 0.74], lip], snow)
  sweep([lip, [6.8, -0.38], [4, -1.32], [2, -3.4], [2, -9]], ice)
}

// Broken blocks of glacier ice, deep blue in the cracks and frosted on
// the sunlit edges. Keep each fracture sharp and batch the whole icefall.
function icefall(b, c) {
  const points = [],
    colours = [],
    indices = []
  const random = b.random
  function serac(s, side, gap, w, h) {
    const depth = w * (0.63 + 0.82 * random())
    const lean = 0.86 * (random() - 0.5)
    const tilt = 0.56 * (random() - 0.5)
    const phase = random() * Math.PI
    const reach = gap + w * 1.26
    const y = edge(c, s, side, reach)[1]
    const corners = 5 + Math.floor(random() * 3)
    const rim = Array.from({ length: corners }, (_, i) => {
      const a = phase + (i + 0.52 * random()) * Math.PI * 2 / corners
      const u = Math.cos(a) * (0.63 + random() * 0.42)
      const v = Math.sin(a) * (0.68 + random() * 0.43)
      const top = 0.8 + tilt * u - 0.15 * v + random() * 0.34
      return { u, v, top, split: random() ** 2 }
    })
    // Keep the fractured seam below the lowest part of the snow cap.
    const seam = 0.19 + random() * 0.32
    const crown = 0.5 + random() * 0.44
    const layers = [
      [-0.5, 1.19, [0.029, 0.18, 0.41, 24]],
      [0.05, 1.08, [0.26, 0.61, 0.85, 24]],
      [seam, 0.99, [0.55, 0.81, 1, 24]],
      [seam + 0.035, 0.86, [0.11, 0.4, 0.65, 24]],
      [seam + 0.11, 0.96, [0.35, 0.67, 0.89, 24]],
      [0.83, crown, [0.74, 0.95, 1.1, 24]],
      [0.93, crown * 0.97, snow],
      [1, crown * 0.73, snow],
    ]
    const rings = layers.map(([t, scale], i) =>
      rim.map(({ u, v, top, split }) => {
        const r = i === 3 ? scale - 0.23 * split : scale
        const height = i === 5 || i === 6 ? t - 0.18 * split : t
        const d = w * (r * u + lean * Math.max(0, t))
        const at = s + depth * (r * v + tilt * t)
        const [x, ground, z] = edge(c, at, side, Math.max(2, reach + side * d))
        return [x, t < 0 ? Math.min(ground - 3, y + t * h) : y + height * h * top, z]
      }),
    )
    const apex = points.length / 3
    const [x, , z] = edge(c, s + tilt * depth, side, reach + side * w * lean)
    points.push(x, y + h * 1.01, z)
    colours.push(...snow)
    for (let i = 0; i < corners; i++) {
      const tone = 0.79 + 0.4 * random()
      for (let j = 0; j < rings.length; j++) {
        const k = points.length / 3
        points.push(...rings[j][i], ...rings[j][(i + 1) % corners])
        const [r, g, blue, mat] = layers[j][2]
        const light = mat === 23 ? 1 : tone
        for (let p = 0; p < 2; p++) colours.push(r * light, g * light, blue * light, mat)
        if (j) indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
      }
      const end = points.length / 3
      indices.push(end - 2, end - 1, apex)
    }
  }

  // The Cwm has isolated islands of blue ice. At the lip of the icefall
  // the towers close in on alternating sides of each bend, then break up
  // again where the glacier spreads out towards Base Camp.
  for (const [from, to, side, height] of [
    [4690, 4800, 1, 11], [4980, 5130, -1, 14], [5500, 5590, -1, 9],
    [6610, 6750, -1, 7], [7280, 7390, 1, 10], [8120, 8270, -1, 12],
    [9060, 9200, 1, 10], [9210, 9490, -1, 16], [9360, 9650, 1, 22],
    [9510, 9780, -1, 29], [9690, 10020, 1, 34], [9840, 10060, -1, 16],
    [10090, 10380, -1, 38], [10120, 10430, 1, 24], [10450, 10670, 1, 40],
    [10550, 10890, -1, 31], [10730, 11140, 1, 35], [10990, 11240, -1, 18],
    [11200, 11530, -1, 33], [11320, 11570, 1, 18], [11520, 11770, -1, 15],
    [11600, 11840, 1, 24], [11980, 12110, -1, 12], [12120, 12220, 1, 8],
  ]) {
    for (let s = from; s < to;) {
      const w = Math.min(19, height * 0.85) * (0.56 + random() * 0.48)
      serac(s, side, 2 + random() * 8, w, height * (0.28 + 0.73 * random()))
      serac(s + w * 0.33, side, 2 + random() * 3, w * 0.65, height * (0.07 + 0.33 * random()))
      if (height > 14) serac(s + 7, side, 20 + random() * 15, w * 1.34, height * (0.45 + 0.59 * random()))
      s += 2 + w * (0.51 + 0.68 * random())
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(points, 3))
  g.setIndex(indices)
  b.emit(g, ice)
  g.attributes.pigment.array.set(colours)
}

export function landmarks(b, c, panel, night) {
  summit(b, c)
  weatherStation(b, c)
  yellowBand(b, c)
  cornice(b, c, 4, 84, -1)
  cornice(b, c, 86, 148, -1)
  cornice(b, c, 116, 188, 1)
  cornice(b, c, 204, 276, 1)
  cornice(b, c, 273, 374, -1)
  cornice(b, c, 610, 763, 1)
  cornice(b, c, 840, 987, 1)
  icefall(b, c)
  // High camps occupy small shelves. The larger tent groups stand on the
  // lateral moraine at Camp II and on the glacier at the foot of the icefall.
  for (const [s, side, count] of [
    [1925, 1, 6], [2012, -1, 8],
    [3470, -1, 3], [3580, 1, 3],
    [5992, 1, 8], [6034, 1, 9], [6085, 1, 12],
    [8842, -1, 7], [8898, 1, 5],
    [12392, 1, 9], [12442, -1, 12],
    [12465, 1, 14], [12533, -1, 11], [12549, 1, 15],
  ]) camp(b, c, night, { s, side, count, seed: s })
}
