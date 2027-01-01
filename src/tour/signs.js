import { BufferGeometry, Float32BufferAttribute } from 'three'
import { gateRadius } from '../courses.js'
import { summitFinish } from './expedition.js'

const colours = { blue: '#005bab', black: '#121924', red: '#ce1831', green: '#0b8453' }
const dark = [0.035, 0.051, 0.07, 8],
  red = [1, 0.028, 0.018, 8],
  blue = [0.016, 0.12, 0.87, 8],
  white = [1.05, 1.08, 1.18, 8]
const orange = [1.2, 0.17, 0.014, 8]
const loopLabel = (c) => (c.closedLoop ? 'CIME FERMÉE' : 'CIME  +' + (c.fork.loop.finish - c.finish) + ' m')

// A single original type atlas covers the piste, finish and lift names.
export function signage(course) {
  const c = document.createElement('canvas')
  const expedition = course.settings.expedition
  c.width = 2048
  c.height = expedition ? Math.ceil((course.lifts.length + 1) / 4) * 128 : 2048
  const g = c.getContext('2d')
  const labels = new Map()
  function label(name, colour, icon) {
    if (labels.has(name)) return
    const slot = labels.size
    const x = (slot % 4) * 512,
      y = Math.floor(slot / 4) * 128
    g.fillStyle = colours[colour] ?? '#102846'
    g.fillRect(x, y, 512, 128)
    g.lineWidth = 4
    g.strokeStyle = 'white'
    g.beginPath()
    g.roundRect(x + 10, y + 9, 492, 110, 15)
    g.stroke()
    g.textBaseline = 'middle'
    if (icon === 'diamonds') {
      g.fillStyle = 'white'
      for (const dx of [47, 94]) {
        g.beginPath()
        g.moveTo(x + dx, y + 26)
        g.lineTo(x + dx + 22, y + 64)
        g.lineTo(x + dx, y + 102)
        g.lineTo(x + dx - 22, y + 64)
        g.fill()
      }
    } else if (icon) {
      g.fillStyle = 'white'
      g.beginPath()
      g.arc(x + 73, y + 64, 40, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = colours[colour] ?? '#102846'
      if (icon === '↖' || icon === '↗') {
        g.save()
        g.translate(x + 73, y + 64)
        g.rotate(icon === '↖' ? -Math.PI / 4 : Math.PI / 4)
        g.beginPath()
        g.moveTo(0, -31)
        g.lineTo(-25, 0)
        g.lineTo(25, 0)
        g.fill()
        g.fillRect(-8, -2, 16, 29)
        g.restore()
      } else {
        g.font = 'bold 64px Arial'
        g.textAlign = 'center'
        g.fillText(icon, x + 73, y + 66)
      }
    }
    g.fillStyle = 'white'
    g.font = 'bold 56px Arial, sans-serif'
    g.textAlign = 'center'
    g.fillText(name, x + (icon ? 308 : 256), y + 68, icon ? 350 : 452)
    labels.set(name, [x + 4, y + 4])
  }
  // The summits use pennants in place of piste signs. Only the finish
  // and any nearby lift stations need lettering.
  if (expedition) {
    label(course.settings.finishName, 'red')
    g.fillStyle = 'white'
    for (const x of [22, 450]) {
      for (let i = 0; i < 4; i++) g.fillRect(x + (i % 2) * 20, 24 + i * 20, 20, 20)
    }
    for (const l of course.lifts) if (l.name) label(l.name)
    return { panel, texture: c.toDataURL() }
  }
  if (course.id === 'remarkables') label('THE REMARKABLES', 'green')
  if (course.id === 'hirafu') label('AYA NISEKO', 'black')
  if (course.id === 'corbet') {
    label('Corbet’s Couloir', 'black', 'diamonds')
    label('Corbet’s Cabin', 'black')
    label('WAFFLES', 'black')
    label('Jackson Hole', 'red')
  }
  for (const [, name, colour] of course.settings.signs) label(name, colour, '↓')
  for (const [, name] of course.settings.welcomes ?? []) label(name)
  if (course.fork || course.closedLoop) {
    label('RACCOURCI', 'black', '↖')
    label(loopLabel(course), 'red', course.closedLoop ? '×' : '↗')
  }
  label(course.settings.finishName, 'red')
  label(course.settings.resort, 'blue')
  label('ALPENGLOW', 'blue')
  if (course.id === 'whistler') {
    label('DUSTY’S', 'red')
    label('Creekside Gondola', 'blue')
  }
  if (course.id === 'streif') {
    label('KITZBÜHEL', 'red')
    label('HAHNENKAMM', 'red')
  }
  if (course.id === 'caron') label('CARON 3200', 'black')
  for (const l of course.lifts) if (l.name) label(l.name)
  function panel(b, name, x, y, z, width, height) {
    const [u, v] = labels.get(name)
    const s = 1 / c.width,
      t = 1 / c.height
    const a = x - width / 2,
      d = x + width / 2,
      h = y - height / 2,
      j = y + height / 2
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute([a, h, z, d, h, z, a, j, z, d, j, z], 3))
    geometry.setAttribute(
      'uv',
      new Float32BufferAttribute(
        [
          u * s,
          1 - (v + 120) * t,
          (u + 504) * s,
          1 - (v + 120) * t,
          u * s,
          1 - v * t,
          (u + 504) * s,
          1 - v * t,
        ],
        2,
      ),
    )
    geometry.setIndex([0, 1, 2, 2, 1, 3])
    b.emit(geometry, [1.15, 1.15, 1.15, 30])
  }
  return { panel, texture: c.toDataURL() }
}

function fence(b, course, s0, s1, side) {
  const posts = []
  for (let s = s0; s <= s1 + 1; s += 4) {
    const x = course.centre(s) + side * (course.width(s, side) + 0.8)
    posts.push(course.world(x, s))
  }
  net(b, course, posts, course.id === 'streif' ? red : orange)
}

function net(b, course, posts, twine) {
  let prev
  for (const { e, n } of posts) {
    const y = course.ground(e, n)
    b.box(e, y + 0.69, -n, 0.072, 1.87, 0.072, red)
    if (prev) {
      const [u, v, h] = prev
      for (const lift of [0.15, 0.57, 0.97, 1.38])
        b.rod([u, h + lift, -v], [e, y + lift, -n], 0.025, twine, 0.025, 3)
      for (let i = 1; i < 8; i++) {
        const f = i / 8
        b.box(u + (e - u) * f, h + 0.75 + (y - h) * f, -v - (n - v) * f, 0.019, 1.23, 0.019, twine)
      }
    }
    prev = [e, n, y]
  }
}

// The bend can hide the gantry on a narrow screen. Show the choice
// above the left piste marker before the last turn.
function advanceSign(b, c, panel) {
  b.box(0, 2.05, 0, 0.15, 5.2, 0.15, dark)
  b.box(-3.2, 4.14, 0, 6.7, 3.45, 0.24, dark)
  b.box(-3.2, 5.89, 0, 6.9, 0.16, 0.56, white)
  panel(b, 'RACCOURCI', -3.2, 4.96, 0.26, 6.54, 1.59)
  panel(b, loopLabel(c), -3.2, 3.32, 0.26, 6.54, 1.59)
}

// The seam between the two panels sits over the exact lane boundary.
function junction(b, c, panel) {
  const { split, offset, loop } = c.fork ?? c.closedLoop
  const middle = c.centre(split)
  const { e, n, axis } = c.world(middle, split)
  const y = c.ground(e, n)
  const w = c.width(split) + 1.8
  b.group(e, y, -n, -axis, () => {
    for (const side of [-1, 1]) {
      const base = c.height(middle + side * w, split) - y - 1
      b.box(side * w, (base + 6.6) / 2, 0, 0.37, 6.6 - base, 0.42, dark)
      b.box(side * w, base + 1.86, 0, 0.77, 3.72, 0.8, orange)
    }
    b.box(0, 6.5, 0, 2 * w + 0.5, 0.45, 0.48, dark)
    b.box(offset, 6.5, 0.25, 22.8, 3.03, 0.37, dark)
    b.box(offset, 8.06, 0.25, 23.2, 0.2, 0.85, white)
    panel(b, 'RACCOURCI', offset - 5.61, 6.5, 0.56, 11.1, 2.8)
    panel(b, loopLabel(c), offset + 5.61, 6.5, 0.56, 11.1, 2.8)
  })
  if (c.closedLoop) {
    // Close Cime just beyond the fork, clear of the shortcut's powder.
    const s = split + 90
    const posts = []
    for (let i = -4; i <= 4; i++) posts.push(loop.world(loop.centre(s) + (i / 4) * loop.width(s), s))
    net(b, c, posts, red)
    return
  }
  // Dye on the approach traces the lane boundary right up to the arch.
  for (let d = 0; d < 28; d += 7) {
    b.patch(1, 8, (u, v) => {
      const s = split - d - 4.5 * v
      const p = c.world(c.centre(s) + offset + 0.46 * (u - 0.5), s)
      return [p.e, c.ground(p.e, p.n) + 0.075, -p.n]
    }, [0.018, 0.29, 0.68, 8])
  }
}

function station(b, c) {
  return (s, x, fn) => {
    const { e, n, bearing } = c.world(x, s)
    b.group(e, c.ground(e, n), -n, -bearing, fn)
  }
}

export function markers(b, c, panel, night) {
  const at = station(b, c)
  if (c.settings.expedition) {
    summitFinish(b, c, panel, night, at)
    competition(b, c, at, 0, c.finish)
    return
  }
  // A trailhead marker and a top-station name help orient the first turns.
  const gate = Math.min(c.width(18) * 0.78, 7.8)
  const trailhead = c.id === 'streif' || c.id === 'corbet' ? [] : c.id === 'whistler' ? [-1] : [-1, 1]
  for (const k of trailhead) {
    at(18, c.centre(18) + k * gate, () => {
      const name = k === -1 && trailhead.length > 1 ? c.settings.resort : c.settings.signs[0][1]
      for (const d of [-1.4, 1.4]) b.box(d, 0.95, 0, 0.115, 3.8, 0.115, dark)
      b.box(0, 2.15, 0, 4.29, 1.22, 0.19, dark)
      b.box(0, 2.79, 0, 4.45, 0.12, 0.32, white)
      panel(b, name, 0, 2.15, 0.101, 4.16, 1.07)
    })
  }
  for (const [s, name, side] of c.settings.welcomes ?? []) {
    // Face the incoming line from outside the rideable shoulder. Plant
    // each post in the bank and keep the sign level with the piste.
    const { e, n } = c.world(c.centre(s) + side * (c.width(s, side) + 5), s)
    const eye = c.world(c.centre(s - 60), s - 60)
    const yaw = -Math.atan2(e - eye.e, n - eye.n)
    const y = c.height(c.centre(s), s)
    b.group(e, y, -n, yaw, () => {
      for (const x of [-3.6, 3.6]) {
        const base = c.ground(e + x * Math.cos(yaw), n + x * Math.sin(yaw)) - y - 1
        b.box(x, (base + 5.7) / 2, 0, 0.37, 5.7 - base, 0.37, dark)
      }
      b.box(0, 4.3, 0, 11.2, 2.8, 0.48, dark)
      b.box(0, 5.77, 0, 11.57, 0.24, 0.77, white)
      panel(b, name, 0, 4.3, 0.41, 11.07, 2.69)
    })
  }
  if (c.fork || c.closedLoop) junction(b, c, panel)
  if (c.fork) {
    const { loop } = c.fork
    onPiste(b, loop, panel, night, loop.branch.from, loop.branch.to)
  }
  onPiste(b, c, panel, night, 0, c.finish)
  finishArch(b, c, panel, at)
}

function onPiste(b, c, panel, night, from, to) {
  const at = station(b, c)
  const split = c.fork?.split ?? from
  const join = c.fork?.common ?? to
  const fork = c.fork ?? c.closedLoop
  const spacing = 27
  let next = from + 160
  for (let s = c.id === 'corbet' ? 59 : 32; s < c.finish - 12; s += spacing) {
    if (s < from || s >= to) continue
    if (c.settings.unmarked && s >= c.settings.unmarked[0] && s < c.settings.unmarked[1]) continue
    const change = c.yaw(s + 34) - c.yaw(s)
    const section = c.settings.signs.findLast(([d]) => s >= d)
    const sign = s >= next && Math.abs(change) < 0.22
    if (sign) next = s + 176
    for (const k of [-1, 1]) {
      // No line of boundary poles down the middle of a trail junction.
      const inside = (c.direct && k < 0) || (c.fork && k > 0)
      if (inside && ((s > split && s < split + 74) || (s > join - 114 && s < join))) continue
      const x = c.centre(s) + k * (c.width(s) + 0.15)
      const colour = section[2] === 'blue' ? blue : section[2] === 'red' ? red : dark
      const show = sign && k === (change < -0.12 ? 1 : -1)
      at(s, x, () => {
        if (fork && k < 0 && s >= fork.split - 70 && s < fork.split - 70 + spacing)
          return advanceSign(b, c, panel)
        b.box(0, 0.69, 0, 0.054, 2.1, 0.054, colour)
        b.box(0, 1.65, 0, 0.083, 0.32, 0.083, k === 1 ? orange : white)
        if (night) b.box(0, 1.84, 0, 0.12, 0.1, 0.12, [1.2, 0.62, 0.18, 29])
        if (!show) return
        b.box(0, 1.28, 0, 2.32, 0.61, 0.09, dark)
        panel(b, section[1], 0, 1.28, 0.051, 2.3, 0.58)
      })
    }
  }
  for (const args of c.settings.nets ?? []) fence(b, c, ...args)
  competition(b, c, at, from, to)
}

function competition(b, c, at, from, to) {
  for (const [i, g] of c.gates.entries()) {
    if (g.s < from || g.s >= to) continue
    for (const k of [-1, 1]) {
      const colour = i % 2 ? blue : red
      at(g.s, g.x + k * gateRadius, () => {
        for (const d of [0, 0.83]) b.box(k * d, 0.93, 0, 0.057, 2.14, 0.057, colour)
        b.box(k * 0.415, 1.26, 0, 0.85, 0.66, 0.048, colour)
        b.box(k * 0.415, 1.47, 0.029, 0.84, 0.042, 0.01, white)
        b.box(k * 0.415, 1.05, 0.029, 0.84, 0.042, 0.01, white)
      })
    }
  }
  for (const j of c.jumps) {
    if (j.roller || j.s < from || j.s >= to) continue
    for (const k of [-1, 1]) {
      at(j.s, j.x + k * j.radius, () => {
        b.box(0, 1.3, 0, 0.072, 2.96, 0.072, blue)
        b.box(k * 0.31, 2, 0, 0.62, 1.28, 0.05, blue)
        b.box(k * 0.31, 1.6, 0.03, 0.62, 0.12, 0.035, white)
      })
    }
    let previous
    for (let i = -16; i <= 16; i++) {
      const d = (j.radius * i) / 16
      const x = j.e + d * j.cos,
        z = j.n - d * j.sin
      const p = [x, c.ground(x, z) + 0.07, -z]
      if (previous) b.rod(previous, p, 0.096, blue, 0.096, 5)
      previous = p
    }
  }
}

// An arch follows the snow across the whole runout, including crossfall.
function finishArch(b, c, panel, at) {
  const s = c.finish,
    x = c.centre(s),
    w = c.width(s) + 1
  const cross = c.height(x + w, s) - c.height(x - w, s)
  const high = Math.max(6, 5 + 0.5 * Math.abs(cross))
  const y = c.height(x, s) + high
  for (const k of [-1, 1]) {
    const pos = x + w * k
    at(s, pos, () => {
      const h = y - c.height(pos, s)
      b.box(0, h / 2 - 0.4, 0, 1.32, h + 1.4, 1.37, red)
      b.box(0, h - 0.68, 0, 1.37, 0.28, 1.4, white)
    })
  }
  at(s, x, () => {
    b.box(0, high, 0, 2 * w, 1.94, 0.97, red)
    const name = c.settings.finishName
    const face = c.id === 'caron' ? 0.71 : 0.51
    panel(b, name, 0, high, face, name.length > 20 ? 13 : 7.45, 1.93)
    for (const k of [-1, 1]) if (w > 12) panel(b, 'ALPENGLOW', k * (w - 5), high, face, 6.1, 1.52)
  })
}
