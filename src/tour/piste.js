// World metres keep the slope angle independent of the skier's heading
// and the varying spacing between sections on the inside of a bend.
export function expeditionReading({ course, x, s, y }) {
  if (!course.settings?.expedition) return ''
  const { e, n } = course.world(x, s)
  const { ground } = course
  const east = ground(e + 3, n) - ground(e - 3, n)
  const north = ground(e, n + 3) - ground(e, n - 3)
  const pitch = Math.atan2(Math.hypot(east, north), 6)
  return Math.round(y).toLocaleString('en-US') + ' m · ' + Math.round(pitch * 180 / Math.PI) + '°'
}

// The two routes share their approach and valley signs. The scenic loop's
// extra distance only counts once it rejoins the shared piste.
export function pisteAt(course, s) {
  if (course.direct && (s < course.branch.from || s >= course.branch.to)) {
    if (s >= course.branch.to) s -= course.finish - course.direct.finish
    course = course.direct
  }
  return course.settings?.signs?.findLast(([start, , , piste]) => s >= start && piste !== null)
}

export function pisteLabel(settings, sign) {
  const [, panel, colour, piste = panel] = sign
  const number = piste.match(/^\d+(?= )/)?.[0] ?? ''
  const name = number ? piste.slice(number.length + 1) : piste
  let symbol = 'circle'
  if (['USA', 'Canada', 'New Zealand'].includes(settings.country)) {
    if (colour === 'blue') symbol = 'square'
    if (colour === 'black') symbol = settings.doubleBlack?.includes(name) ? 'double' : 'diamond'
  }
  return { name, colour, symbol, number }
}

export function pisteDisplay(element) {
  const [marker, title] = element.children
  let current
  return ({ course, s }) => {
    const sign = pisteAt(course, s)
    if (sign === current) return
    current = sign
    element.hidden = !sign
    if (!sign) return
    const { name, colour, symbol, number } = pisteLabel(course.settings, sign)
    marker.dataset.colour = colour
    marker.dataset.symbol = symbol
    const grade = symbol === 'double' ? 'Double black diamond' : colour + ' ' + symbol
    marker.setAttribute('aria-label', number ? grade + ' ' + number : grade)
    marker.textContent = number
    title.textContent = name
  }
}
