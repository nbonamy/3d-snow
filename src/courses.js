// Metres, seconds. Distance s increases down the mountain along world -Z.
export const finish = 1020,
  dt = 1 / 120
export const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n))
export const mix = (a, b, t) => a + (b - a) * t
export const approach = (a, b, rate, seconds) => mix(a, b, 1 - Math.exp(-rate * seconds))
const { sin, cos, abs } = Math
export const centre = (s) => 7 * sin(s * 0.022) + 4 * sin(s * 0.043) - 3 * sin(s * 0.013)
// Smooth transitions keep the bank normals continuous as the run opens up.
export function zone(s, from, to, ramp) {
  const t = clamp(Math.min(s - from, to - s) / ramp)
  return t * t * (3 - 2 * t)
}
export const chute = (s) => zone(s, 115, 352, 72)
export const glacier = (s) => zone(s, 503, 698, 55)
export const glade = (s) => zone(s, 307, 548, 49) + zone(s, 711, 1030, 60)
// The piste is groomed up to the markers. Across them the snow rolls
// into banks, stands of trees, canyon walls and village streets.
function shoulders(id, groomed, finish) {
  return (s, side = 0) => {
    const w = groomed(s)
    if (!side) return w
    let extra
    if (id === 'birch') extra = 7 + 16 * zone(s, 1550, 2000, 74)
    else if (id === 'gorge') extra = 3.5 + 2.4 * (1 + sin(0.048 * s + side * 1.7))
    else if (id === 'bell') extra = 4.5 + 4 * (zone(s, 140, 220, 40) + zone(s, 1160, 1320, 42))
    else if (id === 'cape') extra = 5.5 + 2.3 * sin(0.039 * s + side * 1.3)
    else extra = 9 - 5 * chute(s) - (side > 0 ? 7 : 3) * glacier(s)
    return w + extra * clamp((finish - s - 8) / 60)
  }
}

export const width = shoulders(
  'ambre',
  (s) =>
    14 +
    1.4 * cos(s * 0.046) -
    6 * chute(s) +
    3.6 * glade(s) -
    3 * glacier(s) +
    3 * zone(s, 40, 129, 35) -
    4.8 * zone(s, 677, 765, 38),
  finish,
)
export const iceCentre = (s) => 3.5 - 2 * sin(s * 0.105)
export const iceWidth = (s) => Math.min(7.7 + 1.5 * sin(s * 0.081), (s - 542) * 0.43, (665 - s) * 0.4)
export const icy = (x, s) => abs(x - centre(s) - iceCentre(s)) < iceWidth(s)
export const lips = [108, 245, 423, 515, 716, 849, 951]

const kickers = [55, 151, 257, 371, 479, 582, 681, 795, 910]
// Roll off the quadratic bank at the edge so a crossing is playable.
// Physics, board tracks and the rendered terrain share this profile.
function shoulderHeight(id, d, s, side) {
  const snow = id === 'birch' ? 1 - zone(s, 1590, 2000, 50) : 1
  const lip = (id === 'gorge' ? 0.74 : 0.4) * Math.min(d, 1.6)
  return snow * (lip + d * (id === 'cape' ? -0.2 : 0.08) + 0.22 * sin(d * 0.74) * cos(s * 0.23 + side))
}
export function height(x, s, park = false) {
  const dx = x - centre(s)
  const u = clamp(dx, -width(s), width(s)),
    side = abs(u)
  x = centre(s) + u
  const bank = Math.max(0, side - width(s) * 0.61)
  let y = -s * 0.302 + 1.65 * sin(s * 0.043) - 1.1 * sin(s * 0.072) + 0.32 * sin(s * 0.126)
  y += 0.15 * sin(x * 0.45 + s * 0.057) + 0.08 * cos(x * 0.74 - s * 0.2) + u * 0.042 * sin(s * 0.043)
  y += 0.039 * bank * bank
  // Exposed spine, steep headwall, rolling runout and a banked ice channel.
  y += zone(s, 47, 150, 48) * (2.9 - 0.012 * u * u)
  y -= 4.4 * zone(s, 154, 354, 84)
  y += glacier(s) * (0.014 * u * u - u * 0.077)
  y += glade(s) * (0.54 * cos(u * 0.38 + s * 0.087) + 0.61 * sin(s * 0.114))
  y += zone(s, 620, 808, 77) * (4.4 - 0.007 * u * u)
  for (const lip of park ? kickers : lips) {
    const t = s - lip
    if (park && t > -15 && t < 5) {
      // A long upward transition and a steep drop to the landing.
      const rise = t < 0 ? (1 + t / 15) ** 2 : (1 - t / 5) ** 2
      y += rise * (3.45 + 0.32 * sin(lip)) * (1 - clamp((side - 5) / 4))
    } else if (!park && t > -11 && t < 6) {
      const shape = t < 0 ? (1 + t / 11) ** 2 : (1 - t / 6) ** 2
      y += shape * (1.35 + 0.28 * sin(lip)) * (1 - clamp((side - 4) / 9))
    }
  }
  return y + shoulderHeight('ambre', abs(dx - u), s, Math.sign(dx))
}

export const gateRadius = 3.6
export const gates = [55, 128, 190, 268, 331, 395, 462, 527, 590, 650, 738, 807, 883, 970].map((s, i) => ({
  s,
  x: centre(s) + (i % 2 ? -1 : 1) * (3.5 + 1.6 * sin(s)),
}))

// Short obstacles can be ollied. A spruce calls for a line around it.
export const hazards = [
  [33, 0, 'rock'],
  [77, 7, 'tree'],
  [155, -6, 'rock'],
  [204, 0, 'tree'],
  [229, -4, 'log'],
  [298, 4, 'tree'],
  [352, 8, 'log'],
  [381, 1, 'tree'],
  [475, 0, 'rock'],
  [498, -8, 'tree'],
  [558, -3, 'ice'],
  [615, 5, 'ice'],
  [680, 1, 'tree'],
  [701, 2, 'log'],
  [782, -5, 'tree'],
  [822, 1, 'log'],
  [908, 6, 'tree'],
  [932, 0, 'rock'],
  [994, -2, 'tree'],
].map(([s, x, type]) => ({
  s,
  x,
  type,
  radius: type === 'tree' ? 0.9 : type === 'log' ? 3 : 1.55,
  top: type === 'tree' ? 7 : type === 'log' ? 0.52 : 1.04,
}))

// Pocket glades. The narrow inside lines reward precision. Out wide there
// is room to bank around the entire stand or pop off its windward drift.
const stands = [
  [66, -9, 'rock'],
  [88, 5, 'rock'],
  [153, -4, 'rock'],
  [199, 3, 'rock'],
  [235, -3, 'rock'],
  [290, 4, 'rock'],
  [324, -6],
  [341, 9],
  [360, -9],
  [364, -5],
  [369, -6],
  [385, 3],
  [389, 7],
  [398, 11],
  [419, -3],
  [423, -7],
  [431, -12],
  [451, 8],
  [465, 5],
  [477, -8],
  [492, -4],
  [495, -8],
  [501, -10],
  [515, 8],
  [556, 6, 'ice'],
  [604, 4, 'ice'],
  [643, -5, 'ice'],
  [683, 6, 'rock'],
  [713, -4, 'rock'],
  [751, -6],
  [775, 7],
  [780, 4],
  [787, 9],
  [807, -5],
  [810, -9],
  [822, -11],
  [845, 5],
  [853, 9],
  [861, -10],
  [875, -4],
  [880, -7],
  [884, -10],
  [906, 3],
  [911, 7],
  [915, 11],
  [938, -4],
  [948, -7],
  [972, 6],
  [990, -9],
].map(([s, u, type = 'tree']) => ({
  s,
  x: centre(s) + u,
  type,
  radius: type === 'tree' ? 1 : 1.55,
  top: type === 'tree' ? 8.8 + 3.4 * sin(s) : 1.24,
}))
export const courses = {
  freeride: {
    height,
    launch: 18,
    gates: [],
    hazards: stands,
  },
  freestyle: { height: (x, s) => height(x, s, true), launch: 19, gates: [], hazards: [] },
  race: { height, launch: 11, gates, hazards },
}

// A course owns both the rideable surface and its markers. Coordinates of
// features are [distance, signed offset from centre, rise, optional type].
const dry = () => false
const packed = () => 0
const modes = ['freeride', 'freestyle', 'race']
for (const mode of modes) {
  const park = mode === 'freestyle'
  Object.assign(courses[mode], {
    id: 'ambre',
    finish,
    centre,
    width,
    icy,
    depth: packed,
    spray: { shade: (s) => 0.26 + 0.42 * chute(s) + 0.24 * glade(s) },
    limit: park ? 26 : 31,
    drag: mode === 'freeride' ? 0.0034 : 0.0043,
    jumps: (park ? kickers : lips).map((s) => ({ s, x: centre(s), radius: park ? 9 : 13 })),
    park,
  })
}

// Each survey point gives distance, lateral position and half width.
// Interpolate once at terrain resolution. Limit tangents at the apex of
// each bend so a narrow pass never pinches below its specified width.
function survey(points) {
  function sample(column) {
    const values = new Float64Array(points.at(-1)[0] * 2 + 1)
    const tangent = points.map(([s], i) => {
      if (!i || i === points.length - 1) return 0
      const a = points[i - 1],
        b = points[i + 1]
      const entry = (points[i][column] - a[column]) / (s - a[0])
      const exit = (b[column] - points[i][column]) / (b[0] - s)
      return entry * exit > 0 ? (2 * entry * exit) / (entry + exit) : 0
    })
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      const length = b[0] - a[0]
      for (let j = 0; j <= length * 2; j++) {
        const t = j / (length * 2)
        values[a[0] * 2 + j] =
          mix(a[column], b[column], t * t * (3 - 2 * t)) +
          length * t * (1 - t) * mix(tangent[i - 1], -tangent[i], t)
      }
    }
    return (s) => {
      const index = clamp(s * 2, 0, values.length - 1)
      return mix(values[Math.floor(index)], values[Math.ceil(index)], index % 1)
    }
  }
  return { centre: sample(1), width: sample(2), finish: points.at(-1)[0] }
}

// A long pitch break leaves the new elevation in place downhill.
const drop = (s, at, run, metres) => {
  const t = clamp((s - at) / run)
  return metres * t * t * (3 - 2 * t)
}
function channels(u, s) {
  const split = zone(s, 208, 482, 70) + zone(s, 710, 973, 66) + zone(s, 1470, 1740, 60)
  const spine = u - 2 * sin(s * 0.039)
  return split * Math.exp(-(((abs(spine) - 8) / 4) ** 2))
}

// Jump coordinates are distance, offset, rise and optional shape.
// Gate and obstacle offsets are relative to the same centre line.
const cape = {
  id: 'cape',
  name: 'Black Cape',
  terrain: 'Volcanic ridge',
  ...survey([
    // Three rollers, then split around the wind-scoured ridge.
    [0, 0, 15],
    [87, 5, 12],
    [167, -2, 16],
    [238, -6, 16],
    [305, -24, 18],
    [392, -8, 17],
    [458, 14, 12],
    // Exposed traverse, a short saddle and a second set of rollers.
    [518, 17, 7],
    [573, 2, 10],
    [636, -17, 13],
    [706, -22, 16],
    [792, 7, 18],
    [845, 16, 16],
    [926, -10, 17],
    // The narrows. Enter from the outside before the blind right.
    [1004, -21, 10],
    [1075, 4, 8],
    [1128, 12, 13],
    [1222, -16, 11],
    [1295, -28, 7],
    [1378, -3, 10],
    [1450, 18, 16],
    [1520, 13, 19],
    [1620, -18, 18],
    [1709, -7, 16],
    [1788, 21, 9],
    [1858, 9, 7],
    // Long straight into the headland, then one last cut to the coast.
    [1930, -9, 12],
    [2012, -13, 15],
    [2092, -8, 16],
    [2185, 25, 11],
    [2270, 4, 9],
    [2340, -14, 14],
    [2400, -12, 16],
  ]),
  launch: 21,
  grade: 0.335,
  limit: 36,
  drag: 0.0028,
  depth: (x, s) => 0.7 * channels(x - cape.centre(s), s),
  profile(u, s) {
    return (
      2.4 * sin(s * 0.032) -
      2.6 * channels(u, s) -
      drop(s, 444, 78, 10) -
      drop(s, 1120, 105, 14) -
      drop(s, 1770, 68, 9) -
      drop(s, 2012, 90, 16) +
      u * (zone(s, 460, 622, 44) - zone(s, 1170, 1440, 60)) * 0.16
    )
  },
  jumps: [
    [83, 0, 1.32, 'roller'],
    [129, 0, 1.48, 'roller'],
    [187, 0, 2.35],
    [316, -7, 2.2],
    [394, 7, 1.45, 'roller'],
    [448, -3, 1.8, 'drop'],
    [559, 3, 1.3, 'roller'],
    [605, 1, 1.65, 'roller'],
    [668, -3, 2.6],
    [794, 7, 1.85, 'table'],
    [917, -7, 2.1],
    [1078, 3, 1.1, 'roller'],
    [1138, -2, 1.5, 'drop'],
    [1335, 3, 1.65],
    [1488, -6, 2.1],
    [1603, 7, 2.5, 'table'],
    [1754, 2, 1.6, 'drop'],
    [1902, -3, 1.4, 'roller'],
    [1948, 2, 1.7, 'roller'],
    [2012, 0, 2.65],
    [2176, -4, 1.9],
    [2320, 3, 2.2],
  ],
  radius: 7,
  gates: [
    [53, 5],
    [117, -4],
    [170, 2],
    [253, 6],
    [304, 8],
    [375, -5],
    [433, -1],
    [507, 2],
    [569, 4],
    [611, 3],
    [682, -5],
    [764, -8],
    [838, -4],
    [907, 7],
    [966, -3],
    [1028, 2],
    [1096, 5],
    [1177, -4],
    [1253, 2],
    [1315, 3],
    [1404, -4],
    [1488, 6],
    [1564, 6],
    [1630, 4],
    [1728, -3],
    [1808, 2],
    [1870, -1],
    [1938, 5],
    [1986, 2],
    [2075, 4],
    [2160, -4],
    [2235, 5],
    [2312, 4],
    [2370, 2],
  ],
  obstacles: [
    [64, 9],
    [258, -1, 'fin'],
    [286, 1],
    [336, -10],
    [380, 1, 'fin'],
    [475, 8],
    [530, -5],
    [715, -9],
    [754, 1, 'fin'],
    [807, -10],
    [857, -2, 'fin'],
    [942, 9],
    [991, -5],
    [1063, 5],
    [1159, 6],
    [1240, -5],
    [1304, -4],
    [1398, 6],
    [1458, -2],
    [1522, -1, 'fin'],
    [1590, -7],
    [1648, 2, 'fin'],
    [1681, 9],
    [1780, -5],
    [1840, 5],
    [1926, -8],
    [2052, -8],
    [2115, 0, 'fin'],
    [2171, 6],
    [2249, -4],
    [2308, -7],
    [2355, 5],
  ],
}

const birch = {
  id: 'birch',
  name: 'Silver Birch',
  terrain: 'Powder forest',
  ...survey([
    [0, 0, 18],
    [70, 6, 16],
    [125, -4, 17],
    [195, -17, 12],
    [252, -7, 9],
    [307, 12, 16],
    [370, 6, 19],
    // Widely spaced tree islands give way to a weaving forest corridor.
    [435, -14, 15],
    [504, -7, 11],
    [558, 12, 8],
    [598, 7, 10],
    [656, -14, 12],
    [713, 1, 8],
    [773, 14, 16],
    [860, -6, 18],
    [910, -17, 15],
    [981, 5, 9],
    [1040, 17, 12],
    [1095, -3, 17],
    [1152, -10, 19],
    [1217, 9, 16],
    [1276, 18, 10],
    [1340, -4, 8],
    [1394, -13, 14],
    [1456, 6, 11],
    [1514, 17, 17],
    [1586, 2, 16],
    [1670, -15, 19],
    [1740, -16, 18],
  ]),
  launch: 16,
  grade: 0.264,
  limit: 28,
  drag: 0.0036,
  depth: (x, s) =>
    (1 - zone(s, 1600, 2000, 44)) *
    (0.32 + 0.68 * zone(s, 70, 1580, 120) * zone(abs(x - birch.centre(s) - 6 * sin(s * 0.026)), -5, 10, 5)),
  icy: (_, s) => s > 1640,
  profile(u, s) {
    return (
      1.65 * cos(Math.min(s, 1630) * 0.035) +
      zone(s, 40, 1620, 65) * (0.37 * cos(s * 0.15 + u * 0.38) + 0.36 * sin(u * 0.51 - s * 0.09)) +
      zone(s, 724, 952, 55) * 0.88 * cos(0.42 * u + 0.04 * s) * sin(s * 0.23) -
      drop(s, 505, 60, 6) -
      drop(s, 1284, 62, 7) +
      Math.max(0, s - 1630) * 0.26
    )
  },
  jumps: [
    [75, 0, 1.1],
    [172, -4, 1.24],
    [273, 3, 1.1, 'drop'],
    [366, -6, 1.35],
    [465, 5, 1.15],
    [539, -2, 1.05, 'roller'],
    [637, 4, 1.2],
    [748, -4, 1.25],
    [802, 7, 1.4, 'roller'],
    [886, -4, 1.4],
    [1002, 3, 1.2],
    [1118, -6, 1.35, 'table'],
    [1214, 6, 1.15],
    [1300, -3, 0.85, 'drop'],
    [1405, 5, 1.3],
    [1488, -4, 1.1],
    [1588, -2, 1.35],
  ],
  radius: 5.8,
  gates: [
    [42, 4],
    [107, -5],
    [167, 4],
    [221, 4],
    [266, -3],
    [324, -6],
    [385, 6],
    [455, 4],
    [510, -4],
    [564, -2],
    [624, 4],
    [681, -3],
    [746, -6],
    [817, 4],
    [886, 4],
    [950, -3],
    [1019, -4],
    [1060, 3],
    [1131, 7],
    [1198, -6],
    [1257, -4],
    [1324, 3],
    [1378, -4],
    [1444, -3],
    [1512, 5],
    [1577, -4],
    [1635, 1],
    [1703, -5],
  ],
  obstacles: [
    // Offset clusters leave both a close, straight gap and a wider bypass.
    [95, 7],
    [128, 1],
    [201, -6],
    [236, -4],
    [290, 8],
    [333, 0],
    [400, -3],
    [443, 8],
    [482, 1],
    [533, 4],
    [587, -4],
    [627, -6],
    [679, 5],
    [721, 1],
    [782, -2],
    [845, 5],
    [924, -1],
    [970, 4],
    [1021, 6],
    [1083, -1],
    [1148, -5],
    [1175, 1],
    [1251, -6],
    [1318, 5],
    [1369, 1],
    [1426, 5],
    [1485, 7],
    [1532, -1],
    [1602, -6],
  ].flatMap(([s, u], i) => {
    const side = Math.sign(u) || 1
    const cluster = [
      [s, u, 'tree'],
      [s + 6, u + side * 2.35, 'tree'],
    ]
    if (abs(u) < 4) cluster.push([s + 11, u - side * 2.15, 'tree'])
    if (i % 3 === 0) cluster.push([s + 17, -side * 5, 'log'])
    return cluster
  }),
}

const gorge = {
  id: 'gorge',
  name: 'Echo Gorge',
  terrain: 'Sandstone canyon',
  ...survey([
    [0, 0, 14],
    [62, 8, 12],
    [125, -6, 10],
    [181, -20, 15],
    [267, 9, 17],
    [337, 20, 10],
    [393, 1, 7],
    // A constriction between two bowls. The canyon opens out at the arch.
    [444, -9, 9],
    [520, 16, 15],
    [584, 11, 17],
    [645, -12, 12],
    [704, -21, 7],
    [762, 1, 9],
    [818, 13, 15],
    [908, -16, 18],
    [966, -10, 12],
    [1027, 12, 8],
    [1070, 15, 7],
    [1150, -15, 11],
    [1220, -9, 16],
    [1299, 19, 17],
    [1380, -3, 12],
    [1440, -18, 7],
    [1505, 4, 11],
    [1570, 20, 16],
    [1643, 2, 14],
    [1700, -13, 8],
    [1771, 6, 10],
    [1848, 17, 15],
    [1920, -2, 14],
  ]),
  launch: 18,
  grade: 0.305,
  limit: 31,
  drag: 0.0037,
  profile(u, s) {
    // Steep returns in the two bowls, a flatter floor in the slot.
    const transition = Math.max(0, abs(u) - 2.5)
    const bowl = zone(s, 472, 648, 55) + zone(s, 1180, 1370, 60)
    return (
      1.3 * sin(s * 0.048) -
      drop(s, 392, 74, 8) -
      drop(s, 1020, 66, 8) -
      drop(s, 1490, 70, 9) +
      zone(s, -35, 1910, 62) *
        transition ** 2 *
        (0.034 + 0.021 * Math.sign(u) * sin(s * 0.045) + 0.012 * bowl)
    )
  },
  jumps: [
    [61, 1, 1.6],
    [156, -5, 2],
    [257, 7, 1.8],
    [348, -4, 1.3, 'drop'],
    [454, 2, 1.65],
    [526, 7, 1.8],
    [612, -7, 2.05],
    [734, 2, 1.3, 'roller'],
    [818, -6, 1.6],
    [898, 7, 2.2, 'table'],
    [991, 3, 1.65],
    [1092, -2, 1.65, 'drop'],
    [1203, 7, 1.8],
    [1289, -7, 2.1],
    [1381, 3, 1.4],
    [1502, 4, 1.6],
    [1581, -7, 1.75],
    [1675, 4, 1.7],
    [1782, -3, 1.6],
    [1862, 2, 2],
  ],
  radius: 5.4,
  gates: [
    [40, -4],
    [101, -4],
    [168, 6],
    [235, 2],
    [288, -6],
    [352, 3],
    [410, 2],
    [480, -4],
    [546, -7],
    [604, 6],
    [666, 2],
    [730, -3],
    [799, 5],
    [874, -3],
    [928, -7],
    [1000, -2],
    [1058, 3],
    [1128, 3],
    [1191, -6],
    [1255, -7],
    [1322, 6],
    [1378, 4],
    [1449, -2],
    [1522, 2],
    [1596, -5],
    [1653, 1],
    [1720, 2],
    [1798, -4],
    [1883, 5],
  ],
  obstacles: [
    [92, 6],
    [134, 5],
    [211, 0, 'fin'],
    [295, -3],
    [364, 4],
    [431, -5],
    [494, 1, 'fin'],
    [570, 1, 'fin'],
    [641, 6],
    [704, 4],
    [774, -5],
    [853, 0, 'fin'],
    [949, 3],
    [1012, 5],
    [1102, 5],
    [1168, 1, 'fin'],
    [1248, 0, 'fin'],
    [1337, -2, 'fin'],
    [1407, 5],
    [1474, -4],
    [1548, 1, 'fin'],
    [1628, -4],
    [1716, -4],
    [1814, 0, 'fin'],
    [1887, -7],
  ],
}

const bell = {
  id: 'bell',
  name: 'Bellfall',
  terrain: 'Village at dusk',
  spray: { shade: () => 0.96, twilight: true },
  ...survey([
    [0, 0, 14],
    [61, 7, 12],
    [125, -9, 16],
    [194, -13, 10],
    [247, 4, 14],
    [292, 11, 8],
    [353, -10, 12],
    [414, -6, 16],
    [470, 14, 11],
    [519, 7, 14],
    [561, -6, 7],
    [627, 6, 10],
    [689, 19, 16],
    [756, -4, 12],
    // Tight alley through the village, open orchards, then a late chicane.
    [801, -9, 7],
    [863, 13, 13],
    [931, 4, 15],
    [984, -12, 8],
    [1043, 4, 10],
    [1097, 14, 15],
    [1164, -7, 17],
    [1234, -18, 11],
    [1301, 3, 9],
    [1362, 17, 14],
    [1420, -4, 12],
    [1475, -11, 7],
    [1532, 7, 10],
    [1584, 15, 15],
    [1643, -4, 10],
    [1702, -11, 13],
    [1780, 6, 16],
  ]),
  launch: 16,
  grade: 0.292,
  limit: 29,
  drag: 0.0041,
  profile: (u, s) =>
    1.35 * sin(s * 0.068) +
    0.4 * sin(s * 0.136) +
    0.09 * u * sin(s * 0.037) -
    drop(s, 303, 56, 6) -
    drop(s, 808, 62, 7) -
    drop(s, 1450, 80, 10),
  jumps: [
    [61, 0, 1.2],
    [126, -6, 2.95, 'roof'],
    [207, 2, 1.2],
    [254, 6, 2.65, 'roof'],
    [347, -3, 1.2],
    [409, -7, 2.95, 'roof'],
    [489, 3, 1.2],
    [530, 6, 2.75, 'roof'],
    [629, -2, 1.2],
    [703, -6, 2.45, 'roof'],
    [781, 2, 1.2, 'roller'],
    [868, 5, 2.9, 'roof'],
    [952, -3, 1.4, 'table'],
    [1044, -3, 1.5],
    [1121, 7, 2.95, 'roof'],
    [1198, -5, 1.45],
    [1291, 2, 1.25, 'drop'],
    [1365, -6, 2.75, 'roof'],
    [1439, 3, 1.25],
    [1542, -5, 2.6, 'roof'],
    [1616, 2, 1.35],
    [1715, 0, 2.95],
  ],
  radius: 5,
  gates: [
    [40, -4],
    [100, 4],
    [161, 5],
    [220, -3],
    [287, -3],
    [340, 3],
    [394, 6],
    [453, -4],
    [499, -4],
    [552, 2],
    [610, -3],
    [680, 6],
    [739, 5],
    [806, -2],
    [875, -5],
    [924, -4],
    [980, 2],
    [1038, 2],
    [1105, -6],
    [1160, 3],
    [1222, 4],
    [1286, -2],
    [1355, 5],
    [1405, 5],
    [1474, -2],
    [1552, -2],
    [1604, 4],
    [1658, 4],
    [1734, -4],
  ],
  obstacles: [
    [87, 5, 'tree'],
    [155, -1, 'log'],
    [195, -6, 'tree'],
    [242, -2, 'log'],
    [308, -1, 'pier'],
    [373, 1, 'tree'],
    [443, 5, 'log'],
    [473, -5, 'tree'],
    [554, -3, 'tree'],
    [598, -1, 'log'],
    [660, -2, 'tree'],
    [719, 4, 'tree'],
    [768, -3, 'log'],
    [821, 4, 'tree'],
    [901, 0, 'tree'],
    [938, 6, 'log'],
    [995, 1, 'pier'],
    [1072, 3, 'tree'],
    [1148, -2, 'log'],
    [1234, 3, 'tree'],
    [1286, -4, 'tree'],
    [1334, 1, 'log'],
    [1401, -2, 'tree'],
    [1464, 4, 'tree'],
    [1500, -1, 'pier'],
    [1567, 1, 'log'],
    [1640, 2, 'tree'],
    [1691, -4, 'log'],
  ],
}

const obstacleSize = {
  rock: { radius: 1.45, top: 1.18 },
  log: { radius: 2.7, top: 0.46 },
  tree: { radius: 0.9, top: 9.5 },
  fin: { radius: 2.7, top: 5.2 },
  pier: { radius: 1.65, top: 11 },
}

function buildCourse(slope, mode) {
  const { id, centre, finish, grade, profile, radius } = slope
  const width = shoulders(id, slope.width, finish)
  const park = mode === 'freestyle'
  const race = mode === 'race'
  const jumps = slope.jumps.map(([s, offset, rise, type]) => {
    const roof = type === 'roof'
    // Keep low rollers skimmable even in Freestyle.
    const roller = type === 'roller'
    const kicker = park && !roller
    return {
      s,
      x: centre(s) + offset,
      radius,
      roof,
      roller,
      shape: type,
      rise: kicker ? Math.max(2.85, rise + 1.36) : rise,
    }
  })
  const gates = race
    ? slope.gates.map(([s, u]) => ({
        s,
        x: centre(s) + u,
      }))
    : []
  const hazards = slope.obstacles
    .map(([s, u, type = 'rock']) => {
      const { radius, top } = obstacleSize[type]
      return { s, x: centre(s) + u, type, radius, top: type === 'tree' ? top + 2 * sin(s) : top }
    })
    .filter(
      (h) =>
        !gates.some((g) => abs(g.s - h.s) < 22 && abs(g.x - h.x) < h.radius + gateRadius) &&
        !jumps.some((j) => {
          const d = j.s - h.s
          if (!park) return d < 18 && d > -25 && abs(j.x - h.x) < h.radius + 3
          // Clear a diagonal run-in from the previous turn, then
          // leave space directly downhill of the lip for a landing.
          if (d <= -64 || d >= 36) return false
          const aim = mix(j.x, centre(j.s - 36), clamp(d / 36))
          return abs(aim - h.x) < h.radius + 5 || (d < 0 && abs(h.x - centre(h.s)) < h.radius + 3)
        }),
    )
  function height(x, s) {
    const dx = x - centre(s)
    const u = clamp(dx, -width(s), width(s))
    x = centre(s) + u
    const shoulder = id === 'birch' ? 1 - zone(s, 1590, 2000, 50) : 1
    let y = -s * grade + profile(u, s) + shoulder * 0.046 * Math.max(0, abs(u) - width(s) * 0.69) ** 2
    for (const jump of jumps) {
      const t = s - jump.s
      if (t <= -18 || t >= 24) continue
      const side = abs(x - jump.x)
      if (side >= radius) continue
      let face
      if (jump.shape === 'table') face = t < 0 ? zone(t, -18, 18, 14) : Math.max(0, 1 - t / 7) ** 2
      else if (jump.shape === 'drop') face = t < 0 ? (1 + t / 18) ** 1.5 : Math.max(0, 1 - t / 2) ** 2
      else face = t < 0 ? Math.max(0, 1 + t / 16) ** 2 : Math.max(0, 1 - t / 6) ** 2
      y += jump.rise * face * zone(side, -radius, radius, radius * 0.53)
    }
    return y + shoulderHeight(id, abs(dx - u), s, Math.sign(dx))
  }
  return {
    id,
    centre,
    width,
    finish,
    height,
    jumps,
    gates,
    hazards,
    park,
    depth: slope.depth ?? packed,
    spray: slope.spray,
    icy: slope.icy ?? dry,
    launch: race ? 14 : slope.launch,
    limit: park ? 26 : slope.limit,
    drag: slope.drag,
  }
}

export const slopes = {
  ambre: { id: 'ambre', name: 'Col d’Ambre', terrain: 'Alpine pass', finish, modes: courses },
}
for (const slope of [cape, birch, gorge, bell]) {
  const { id, name, terrain, finish } = slope
  slopes[id] = {
    id,
    name,
    terrain,
    finish,
    modes: Object.fromEntries(modes.map((mode) => [mode, buildCourse(slope, mode)])),
  }
}
