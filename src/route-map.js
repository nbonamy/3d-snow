import { clamp } from '@nbonamy/3d-engine-snow/math.js'
import { railX } from '@nbonamy/3d-engine-snow/rails.js'

const { min, max, cos, sin, atan2 } = Math
const width = 200
const height = 180
const pad = 15

// Unlike a piste, the park has several parallel lines. Widen it a little
// so the gap between a jump and a rail is readable on a phone.
function parkPreview(course, s, x, heading) {
  // Keep the stadium lip in view all the way from the Big Air start.
  const scale = course.rails.length ? 1.2 : 0.8
  const project = (x, at) => ({ x: width / 2 + 2.4 * x, y: 143 - scale * (at - s) })
  const from = max(0, s - 19),
    to = min(course.finish, s + 130 / scale)
  const arrow = { ...project(x, s), angle: atan2(2.4 * sin(heading), scale * cos(heading)) }
  const edges = [-1, 1].map((side) => {
    const edge = (at) => project(course.centre(at) + side * course.width(at), at)
    const points = []
    for (let at = from; at < to; at += 6) points.push(edge(at))
    return [...points, edge(to)]
  })
  const rails = []
  for (const q of course.rails) {
    if (q.end <= from || q.s >= to) continue
    const a = max(q.s, from),
      b = min(q.end, to)
    rails.push({ a: project(railX(q, a), a), b: project(railX(q, b), b), box: q.kind === 'box' })
  }
  const jumps = course.jumps
    .filter((j) => j.s >= from && j.s <= to)
    .map((j) => ({ ...project(j.x, j.s), radius: j.half * 2.4 }))
  return { arrow, edges, rails, jumps, finish: to === course.finish }
}

// Use the measured world line on the resorts. Their cross-track x alone
// would turn even a hairpin into a straight line.
export function routePreview({ course, s, x, heading }) {
  if (course.stadium) return parkPreview(course, s, x, heading)
  const point = course.world ?? ((e, n) => ({ e, n, bearing: 0 }))
  const centre = (at, route = course) => (route.world ?? point)(route.centre(at), at)
  // Anchor the arrow to the route. Lateral position only picks the lane at a fork.
  const here = centre(s)
  const a = centre(max(0, s - 12))
  const b = centre(min(course.finish, s + 16))
  const slope = atan2(b.e - a.e, b.n - a.n)
  const turn = heading + here.bearing - slope
  // Share the turn between the map and arrow so the line stays readable
  // in quick linked carves. Use travel direction even in switch or a spin.
  const angle = atan2(sin(turn), cos(turn))
  const pan = slope + angle * 0.3
  const u = cos(pan)
  const v = sin(pan)
  let left = 0,
    right = 0,
    top = 0,
    bottom = 0
  const project = (at, route) => {
    const p = centre(at, route)
    const e = p.e - here.e
    const n = p.n - here.n
    const x = e * u - n * v
    const y = -n * u - e * v
    left = min(left, x)
    right = max(right, x)
    top = min(top, y)
    bottom = max(bottom, y)
    return { x, y }
  }
  function line(route, from, to) {
    const points = []
    for (let at = from; at < to; at += 4) points.push(project(at, route))
    points.push(project(to, route))
    return points
  }
  const past = line(course, max(0, s - 24), s)
  const end = min(course.finish, s + 120)
  const fork = course.fork
  const choice = fork && s < fork.split && end > fork.split
  const loop = choice && x - course.centre(s) > fork.offset
  const ahead = line(loop ? fork.loop : course, s, end)
  const branch = choice ? line(loop ? course : fork.loop, fork.split, end) : []

  // Hold a fixed scale unless a wide shortcut or a hairpin needs more room.
  const scale = min(1, (width - 2 * pad) / (right - left), (height - 2 * pad) / (bottom - top))
  const arrow = {
    x: clamp(width / 2, pad - left * scale, width - pad - right * scale),
    y: clamp(140, pad - top * scale, height - pad - bottom * scale),
    angle: angle * 0.7,
  }
  for (const p of [...past, ...ahead, ...branch]) {
    p.x = arrow.x + p.x * scale
    p.y = arrow.y + p.y * scale
  }
  return { past, ahead, branch, arrow }
}

export function routeMap(canvas) {
  const ctx = canvas.getContext('2d')
  ctx.scale(canvas.width / width, canvas.height / height)
  ctx.lineCap = ctx.lineJoin = 'round'
  function stroke(points, colour, weight) {
    ctx.beginPath()
    for (const p of points) ctx.lineTo(p.x, p.y)
    ctx.lineWidth = weight
    ctx.strokeStyle = colour
    ctx.stroke()
  }
  function drawPark({ edges, rails, jumps, finish }) {
    ctx.beginPath()
    for (const p of [...edges[0], ...edges[1].slice().reverse()]) ctx.lineTo(p.x, p.y)
    const fade = ctx.createLinearGradient(0, pad, 0, height - pad)
    fade.addColorStop(0, '#091e3900')
    fade.addColorStop(0.25, '#091e3954')
    fade.addColorStop(0.8, '#091e3954')
    fade.addColorStop(1, '#091e3900')
    ctx.fillStyle = fade
    ctx.fill()
    for (const edge of edges) stroke(edge, '#fffdf5e0', 2)
    for (const { a, b, box } of rails) {
      stroke([a, b], '#10213b', box ? 9 : 6)
      stroke([a, b], box ? '#ff9554' : '#56f0fa', box ? 6.5 : 4)
    }
    for (const { x, y, radius } of jumps) {
      const chevron = [
        { x: x - radius, y: y + 6 },
        { x, y },
        { x: x + radius, y: y + 6 },
      ]
      stroke(chevron, '#1476d6', 8)
      stroke(chevron, '#fffdf5', 3.5)
    }
    if (finish)
      stroke(
        edges.map((e) => e.at(-1)),
        '#ff652d',
        4.5,
      )
  }
  function drawPiste({ past, ahead, branch }) {
    if (past.length > 1) {
      const start = past[0]
      const end = past.at(-1)
      const fade = ctx.createLinearGradient(start.x, start.y, end.x, end.y)
      fade.addColorStop(0, '#ffffff47')
      fade.addColorStop(1, '#ffffffbb')
      stroke(past, fade, 4.5)
    }
    if (branch.length) {
      stroke(branch, '#10213b73', 5)
      stroke(branch, '#ffffffae', 3)
    }
    stroke(ahead, '#10213b73', 6.5)
    stroke(ahead, '#fffdf5', 4.5)
    stroke(ahead.slice(-3), '#ff652d', 4.5)
  }
  return (r) => {
    const preview = routePreview(r)
    const { arrow } = preview
    ctx.clearRect(0, 0, width, height)
    if (preview.edges) drawPark(preview)
    else drawPiste(preview)
    ctx.save()
    ctx.translate(arrow.x, arrow.y)
    ctx.rotate(arrow.angle)
    ctx.beginPath()
    ctx.moveTo(0, -11)
    ctx.lineTo(9, 9)
    ctx.lineTo(0, 6)
    ctx.lineTo(-9, 9)
    ctx.closePath()
    ctx.fillStyle = '#ff5924'
    ctx.fill()
    ctx.lineWidth = 1.4
    ctx.strokeStyle = '#fffdf5'
    ctx.stroke()
    ctx.restore()
  }
}
