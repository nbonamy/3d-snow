import { hirafu } from './hirafu.js'
import { remarkables } from './remarkables.js'
import { jackson } from './jackson.js'
import { whistler } from './whistler.js'
import { streif } from './streif.js'
import { landmarks as everest } from './everest.js'
import { landmarks as montblanc } from './montblanc.js'

const graphite = [0.036, 0.047, 0.063, 8]
const silver = [0.44, 0.52, 0.57, 9]
const snow = [0.91, 0.96, 1.08, 23]
const timber = [0.32, 0.154, 0.082, 8]

function rail(b, x, y, z, width) {
  for (let i = 0; i < 2; i++) b.box(x, y + 0.42 + i * 0.69, z, width, 0.061, 0.061, silver)
  const n = Math.ceil(width / 1.82)
  for (let i = 0; i <= n; i++) b.box(x + width * (i / n - 0.5), y + 0.54, z, 0.062, 1.11, 0.062, graphite)
}

// The panoramic restaurant on Cime Caron shares the ridge with VT33.
// Its viewing deck cantilevers over the north face of the mountain.
function caron(b, c, panel, night) {
  const level = c.ground(34, 66)
  const glass = night ? [1.21, 0.69, 0.27, 29] : [0.052, 0.137, 0.196, 9]
  b.group(34, level, -66, 0.47, () => {
    b.box(0, -2.5, 0, 20, 11.3, 15, graphite)
    b.box(0, 2.4, 0, 21, 1.12, 16, silver)
    b.box(0, 4.59, 0, 21.74, 3.54, 16.19, glass)
    for (const k of [-1, 1]) {
      for (let i = -6; i <= 6; i++) b.box(i * 1.72, 4.58, k * 8.15, 0.166, 3.5, 0.23, graphite)
      for (let i = -4; i <= 4; i++) b.box(k * 10.91, 4.58, i * 1.83, 0.23, 3.5, 0.18, graphite)
      rail(b, 0, 7.83, k * 8.7, 22.26)
    }
    b.box(0, 6.8, 0, 22.77, 1.18, 17.92, timber)
    b.box(0, 7.64, 0, 23.08, 0.56, 18.3, snow)
    panel(b, 'CARON 3200', -1, 6.8, 9, 5.23, 1.24)
    b.box(0, 2.6, 9.86, 22, 0.55, 4, graphite)
    b.box(0, 2.89, 9.86, 22, 0.2, 4, snow)
    rail(b, 0, 3, 11.77, 22)
    for (let i = 0; i < 3; i++) {
      const x = -7.6 + i * 0.74
      b.rod([x, 7.5, -5], [x, 14 + i, -5], 0.082, silver, 0.045, 5)
    }
    b.group(-1, 0, -6, Math.PI / 2, () => {
      b.box(7, 2.53, 0, 19, 0.57, 2.91, graphite)
      rail(b, 7, 2.79, 1.4, 19)
      rail(b, 7, 2.79, -1.4, 19)
    })
  })
  // Parallel queue lanes beside the transfer between Caron and Cime Caron.
  for (let i = 0; i < 6; i++) {
    const x = 203 - i * 3
    for (let j = 0; j < 5; j++) {
      const n = 1920 - 4 * j
      const y = c.ground(x, n)
      b.box(x, y + 0.57, -n, 0.088, 1.51, 0.088, silver)
      if (j) b.rod([x, y + 0.83, -n], [x, c.ground(x, n + 4) + 0.83, -n - 4], 0.042, graphite, 0.042, 4)
    }
  }
}

function swissFlags(b, c) {
  const red = [0.93, 0.016, 0.021, 8]
  const white = [1.22, 1.24, 1.3, 8]
  for (const [s, k] of [
    [22, -1],
    [51, 1],
    [1288, -1],
    [2410, 1],
    [6416, -1],
    [8940, 1],
    [11780, -1],
    [13461, 1],
  ]) {
    const x = c.centre(s) + k * (s === 22 ? 10.7 : c.width(s, k) + 1.4)
    const { e, n, bearing } = c.world(x, s)
    b.group(e, c.ground(e, n), -n, -bearing + 0.2, () => {
      b.cyl(0, 2.92, 0, 0.084, 7.3, silver, 0.052, null, 6)
      b.cyl(0, 0.72, 0, 0.19, 1.68, red, 0.19, null, 6)
      for (let i = 0; i < 10; i++) {
        const x = (i + 0.5) * 0.234
        const y = 5.32 - x * 0.085
        const z = 0.114 * Math.sin(x * 3)
        const angle = -Math.atan(0.342 * Math.cos(x * 3))
        const rot = [0, angle, -0.082]
        b.box(x, y, z, 0.253, 2.34, 0.035, red, 0, rot)
        if (i >= 2 && i <= 7) b.box(x, y, z, 0.253, i === 4 || i === 5 ? 1.43 : 0.47, 0.049, white, 0, rot)
      }
    })
  }
}

export function landmarks(b, c, panel, night) {
  if (c.id === 'everest') everest(b, c, panel, night)
  if (c.id === 'montblanc') montblanc(b, c, panel, night)
  if (c.id === 'remarkables') remarkables(b, c, panel, night)
  if (c.id === 'hirafu') hirafu(b, c, panel, night)
  if (c.id === 'corbet') jackson(b, c, panel, night)
  if (c.id === 'whistler') whistler(b, c, panel, night)
  if (c.id === 'streif') streif(b, c, panel, night)
  if (c.id === 'caron') caron(b, c, panel, night)
  if (c.id === 'zermatt') swissFlags(b, c)
}
