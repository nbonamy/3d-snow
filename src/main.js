import './style.css'
import { sound } from '@nbonamy/3d-engine-snow/audio.js'
import { railName, railPoints } from '@nbonamy/3d-engine-snow/rails.js'
import { createView } from './view.js'
import {
  start,
  advance,
  score,
  progress,
  coasting,
  gatePenalty,
  gateSeconds,
  coast,
  dt,
  clamp,
  canPop,
  canTrick,
  airLabel,
  hasRotation,
  releasePose,
  trickScore,
  multiplier,
  perfectBonus,
  landingPoints,
} from './run.js'
import { bestFor, eventFor, isPersonalBest, recorder, resultFor, sample, trailCourse } from './arcade.js'
import { openRecords } from './records.js'
import { trackRuns } from './analytics.js'
import { collectionFor, destinations, tour, courseFor } from './tour/index.js'
import { parks } from './park.js'
import { Heat, latePointsPerSecond, winner } from './duel.js'
import { Match } from './match.js'
import { invitations, lobby } from './lobby.js'
import { scoreSnow } from './score-snow.js'
import { routeMap } from './route-map.js'
import { pisteDisplay } from './tour/piste.js'

const $ = (selector) => document.querySelector(selector)
const trackRun = trackRuns('alpenglow')
const body = document.body,
  audio = sound(),
  keys = new Set(),
  grabShifts = new Set()
let r = start('freeride'),
  capture = recorder(),
  match,
  finish,
  draw,
  pairView = false,
  grab = false,
  state = 'welcome',
  pointer,
  preload,
  spinFinger,
  soloShift,
  switchStance = false,
  jump = false,
  accumulator = 0,
  elapsed = 0,
  last = 0
const pad = (n) => String(n).padStart(2, '0')
const clock = (t, digits = 2) => {
  const unit = 10 ** digits
  const ticks = Math.floor(t * unit + 1e-7)
  const seconds = Math.floor(ticks / unit)
  return Math.floor(seconds / 60) + ':' + pad(seconds % 60) + '.' + String(ticks % unit).padStart(digits, '0')
}
const points = (n) => n.toLocaleString('en-US') + ' pts'
const active = () => state === 'riding'
const formatBest = (best, mode) => (mode === 'freestyle' ? points(best.value) : clock(best.value / 1000))
const scoreboard = $('#duel-scores')
const callout = $('#callout')
const scoreEffect = scoreSnow($('#score-snow'), callout)
const drawRoute = routeMap($('#route-map'))
const showPiste = pisteDisplay($('#piste'))
const runCaption = $('#run-caption')
const runStat = $('#run-stat')
$('#perfect span').textContent = 'Perfect ×' + perfectBonus

function change(next) {
  trackRun(next, r, !!match)
  state = body.dataset.state = next
  clearControls()
  if (r) $('#distance').textContent = distance(r.course.finish)
  if (!active()) audio.silence()
  if (match && next === 'finished') $('#result').replaceChildren(scoreboard)
  else if (scoreboard.parentElement !== $('aside')) $('aside').prepend(scoreboard)
  if (match && !active()) return matchOverlay()
  if (active()) {
    if (!r.time) {
      capture = recorder()
      finish = null
    }
    audio.wake()
    last = performance.now()
    updateStats()
    return
  }
  if (state === 'finished') {
    finish = { value: resultFor(r), ghost: capture(r) }
    const result = {
      race: r.hits + '/' + r.course.gates.length + ' gates · +' + gatePenalty(r) + 's',
      freeride: Math.round(r.peak * 3.6) + ' km/h · Best combo ×' + r.bestChain,
      freestyle: r.landings + ' landed · Best combo ' + r.bestChain,
    }
    finish.summary = result[r.mode]
    if (r.bestTrick) finish.trick = 'Top trick · ' + r.bestTrick.name + ' · ' + points(r.bestTrick.points)
    $('h1').textContent = r.mode === 'freestyle' ? points(r.points) : clock(score(r))
    refreshFinish()
    if (isPersonalBest(eventFor(current), finish.value)) openRecords(current, finish, refreshFinish, true)
  } else $('h1').textContent = state === 'paused' ? 'Paused' : 'Alpenglow'
  $('#go span').textContent = state === 'finished' ? 'Ride again' : state === 'paused' ? 'Resume' : 'Drop in'
}
function clearControls() {
  keys.clear()
  grabShifts.clear()
  pointer = null
  preload = null
  spinFinger = null
  soloShift = null
  switchStance = false
  jump = false
  grab = false
}
function pause() {
  if (match) match.pause()
  else change('paused')
}
function ride(reset = false) {
  if (match) {
    if (reset || !match.host) return
    if (state === 'paused') match.resume()
    if (state === 'finished') match.start()
    return
  }
  if (state === 'loading') return
  if (reset || state !== 'paused') {
    r = start(r.mode, r.course, r.ride)
    accumulator = 0
  }
  change('riding')
}
function mute() {
  const muted = audio.mute()
  $('#audio').classList.toggle('muted', muted)
  $('#audio').setAttribute('aria-label', muted ? 'Unmute' : 'Mute')
}
function updateStats() {
  drawRoute(r)
  showPiste(r)
  const clear = canTrick(r)
  const grinding = !!r.rail
  if (r.course.rails?.length) {
    const slide =
      grinding ||
      (!r.air &&
        r.course.rails.some(
          (rail) => rail.s >= r.s && rail.s - r.s < Math.max(13, 2.2 * r.speed) && Math.abs(rail.x - r.x) < 4,
        ))
    const button = $('#grab')
    const label = slide ? 'Slide' : 'Grab'
    if (button.textContent !== label) button.textContent = label
    button.disabled = !slide && !clear && !r.grabbing && !grab
  } else $('#grab').disabled = !clear && !r.grabbing
  const ready = preload && r.time >= preload.readyAt && canPop(r)
  const gasOff = coasting(r)
  const tuckLabel = gasOff ? 'Coast' : r.ride === 'sled' ? 'Power' : 'Tuck'
  spinButton.hidden = !clear && spinFinger == null
  const stance = gasOff ? 'Reverse · Gas off' : r.backwards ? 'Switch' : ''
  const exit = r.blocked && !r.speed ? (r.blocked > 0 ? '← Steer left' : 'Steer right →') : ''
  const rotating = r.air && (r.spinInput || r.flipInput || hasRotation(r))
  $('#stance').textContent = exit || (clear && !rotating && !touch.matches ? '← → Spin · ↑ ↓ Flip' : stance)
  if (preload) jumpButton.textContent = ready ? 'Release' : tuckLabel
  else if (r.air) jumpButton.textContent = tuckLabel
  else jumpButton.textContent = gasOff ? 'Hop' : r.ride === 'sled' ? 'Gas' : 'Jump'
  const move = $('#move')
  const park = r.mode === 'freestyle'
  const age = r.time - r.eventTime
  const airtime = r.air > 0.12 && ((park && clear) || rotating || r.grabTime)
  const banked = park && !grinding && !r.air && r.award?.name === r.move
  const linked = banked && r.award.multiplier > 1
  const combo = linked && age >= 1
  const perfect = banked && !combo && r.award.perfect === true
  const lost = park && !grinding && !r.air && r.loss?.name === r.move
  if (grinding) move.textContent = railName(r) + ' · ' + r.railMeters.toFixed(1) + ' m'
  else if (airtime) move.textContent = airLabel(r) + (rotating ? '' : ' · ' + r.air.toFixed(1) + 's')
  else move.textContent = r.move + (r.chain > 1 && !park ? ' ×' + r.chain : '')
  if (combo) $('#combo').textContent = 'Combo ×' + r.award.multiplier
  const pose = airtime && releasePose(r)
  const pending = park && airtime ? trickScore(r, pose) : null
  let value = ''
  if (grinding) value = points(railPoints(r))
  else if (rotating && pose.aligned && (pose.spins || pose.flips) && (r.spinInput || r.flipInput)) {
    value = 'Release'
  } else if (pending) {
    value =
      pending.base.toLocaleString('en-US') +
      ' ×' +
      pending.multiplier +
      (pending.multiplier < 1 ? ' · Repeat' : '')
  } else if (linked && !combo) {
    value = points(landingPoints(r.award, 1))
  } else if (banked) {
    value = '+' + points(r.award.points) + (r.award.multiplier < 1 ? ' · Repeat' : '')
  } else if (lost) {
    if (r.loss.points) value = points(r.loss.points)
    else if (r.loss.multiplier > 1) value = '×' + r.loss.multiplier
  }
  const award = $('#award')
  if (award.textContent !== value) award.textContent = value
  callout.classList.toggle('gate', !airtime && r.move === 'Gate')
  callout.classList.toggle('grinding', grinding)
  callout.classList.toggle('banked', banked)
  callout.classList.toggle('combo', combo)
  callout.classList.toggle('perfect', perfect)
  callout.classList.toggle('lost', lost)
  scoreEffect(age, perfect, lost && value)
  const duration = linked ? 2.4 : lost && value ? 2.2 : perfect ? 1.95 : banked ? 1.67 : 1.05
  callout.style.opacity = airtime || grinding ? 1 : clamp((duration - age) * 4)
  callout.style.transform = 'translateY(' + (airtime || grinding ? 0 : -6 * clamp(age)) + 'px)'
  $('strong').textContent = Math.round(r.speed * 3.6)
  $('time').textContent = park ? points(r.points) : clock(score(r))
  const status = $('#gates')
  const penalty = $('#penalty')
  let cost = ''
  status.style.color = ''
  let caption = ''
  let stat = ''
  if (r.mode === 'race') {
    const split = r.next > 0 && r.time - r.split < 1.25
    stat = r.hits + ' / ' + r.course.gates.length + ' gates'
    if (split) status.style.color = r.passed ? '#aaffcb' : '#ffb18e'
    if (split && r.splitPenalty) cost = '+' + r.splitPenalty + 's penalty'
    else if (r.pendingGates) cost = '+' + r.pendingGates * gateSeconds + 's pending'
    else if (gatePenalty(r)) cost = '+' + gatePenalty(r) + 's total'
  } else if (park) {
    caption = r.chain ? 'Combo ' + r.chain + ' · ' : 'Run score'
    if (r.chain) stat = 'Next ×' + multiplier(r)
    if (match?.heat?.other.finished) cost = 'Rival finished · −' + latePointsPerSecond + ' pts/s'
  } else if (r.chain > 1) stat = 'Combo ×' + r.chain
  else caption = r.mode
  if (runCaption.textContent !== caption) runCaption.textContent = caption
  if (runStat.textContent !== stat) runStat.textContent = stat
  if (penalty.textContent !== cost) penalty.textContent = cost
  const gap = $('#ghost-gap')
  gap.hidden = !current.ghost
  if (current.ghost) {
    const { frames } = current.ghost
    const course = trailCourse(frames, r.course)
    const s = sample(frames, r.time * 1000)[1]
    const metres = Math.round(course === r.course ? r.s - s : progress(r) - progress({ course, s }))
    gap.textContent = current.ghost.name + ' · ' + (metres > 0 ? '+' : '') + metres + ' m'
  }
  const base = r.course.direct ?? r.course
  $('#progress').style.transform = 'scaleX(' + progress(r) / base.finish + ')'
}
$('#go').onclick = () => ride()
$('#pause').onclick = pause
$('#restart').onclick = () => ride(true)
$('#audio').onclick = mute
$('#resolution').onchange = ({ target }) => {
  view.setResolution(target.value === 'auto' ? 'auto' : Number(target.value))
}
// Track the originating key or finger. A button already held across a
// natural takeoff must never turn its release into an accidental spin.
function pressJump(id) {
  if (!active() || preload != null) return
  preload = { id, startedAt: r.time, readyAt: r.time + (r.air ? 0.25 : 0) }
}
function releaseJump(id) {
  if (preload?.id !== id) return
  const tap = r.time - preload.startedAt <= 0.22
  if (active() && !r.air && r.time >= preload.readyAt) jump = tap || canPop(r)
  preload = null
}
const touch = matchMedia('(pointer: coarse)')
const spinButton = $('#spin')
spinButton.onpointerdown = (e) => {
  if (!active() || spinFinger != null) return
  spinButton.setPointerCapture(e.pointerId)
  spinFinger = e.pointerId
}
spinButton.onlostpointercapture = (e) => {
  if (spinFinger === e.pointerId) spinFinger = null
}
const jumpButton = $('#jump')
jumpButton.onpointerdown = (e) => {
  jumpButton.setPointerCapture(e.pointerId)
  pressJump(e.pointerId)
}
jumpButton.onpointerup = (e) => releaseJump(e.pointerId)
jumpButton.onlostpointercapture = (e) => {
  if (preload?.id === e.pointerId) preload = null
}
$('#grab').onpointerdown = (e) => {
  grab = true
  e.currentTarget.setPointerCapture(e.pointerId)
}
$('#grab').onlostpointercapture = () => {
  grab = false
}
const held = (...codes) => codes.some((c) => keys.has(c))
// Decide on release so pressing Shift before a direction still starts a drift.
addEventListener('pointerdown', () => {
  soloShift = null
})
addEventListener('keydown', (e) => {
  if (!e.repeat) soloShift = null
  if (picker.open || $('#arcade').open || state === 'loading' || e.ctrlKey || e.altKey || e.metaKey) return
  const c = e.code
  if (e.target.name === 'resolution' && (c === 'Space' || c.startsWith('Arrow'))) return
  if (c === 'Enter' && e.target instanceof HTMLButtonElement) return
  if (c === 'Space' && !active() && e.target.closest?.('button, a')) return
  if (c === 'Enter' && e.target.closest?.('a')) return
  if (c === 'Space' || c.startsWith('Arrow')) e.preventDefault()
  if (e.repeat) return
  if (active()) {
    if (c === 'ShiftLeft' || c === 'ShiftRight') {
      if (r.air || r.rail) grabShifts.add(c)
      else if (!keys.size && !pointer && !preload) soloShift = c
    }
    keys.add(c)
  }
  if (c === 'KeyM') return mute()
  if (c === 'KeyH') return body.classList.toggle('cinematic')
  if (c === 'KeyR') return ride(true)
  if (c === 'Escape' || c === 'KeyP') {
    if (active() || state === 'countdown') pause()
    else if (state === 'paused') ride()
    return
  }
  // A late carve or tuck must not dismiss a shared pause or start a rematch.
  if (match && !active()) {
    if (c === 'Enter') ride()
    return
  }
  // Read held directions at each physics tick, across takeoff and landing.
  const forward = c === 'KeyW' || c === 'ArrowUp'
  if (
    !active() &&
    ['Enter', 'Space', 'ArrowUp', 'KeyW', 'ArrowRight', 'ArrowLeft', 'KeyA', 'KeyD'].includes(c)
  ) {
    ride()
    keys.add(c)
  } else if (active() && (c === 'Space' || (forward && !r.air))) pressJump(c)
})
addEventListener('keyup', (e) => {
  if (e.code === soloShift) {
    // Two taps between frames cancel each other.
    if (active() && !r.air) switchStance = !switchStance
    soloShift = null
  }
  keys.delete(e.code)
  grabShifts.delete(e.code)
  releaseJump(e.code)
})
addEventListener('blur', () => {
  if (match) clearControls()
  else if (active()) change('paused')
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (active() || state === 'countdown')) pause()
})
const canvas = $('canvas')
canvas.onpointerdown = (e) => {
  if (state === 'loading' || pointer || (match && !active())) return
  if (!active()) ride()
  if (!active()) return
  canvas.setPointerCapture(e.pointerId)
  pointer = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    spin: 0,
    flip: 0,
    turn: 0,
    brake: false,
  }
}
canvas.onpointermove = (e) => {
  if (pointer?.id !== e.pointerId) return
  const dx = e.clientX - pointer.x
  const dy = e.clientY - pointer.y
  pointer.turn = clamp(dx / Math.min(96, innerWidth * 0.19), -1, 1)
  pointer.brake = dy > 55
  // Return to the touch origin or lift the finger to stop rotating.
  pointer.spin = Math.abs(dx) >= 28 ? Math.sign(dx) : 0
  pointer.flip = Math.abs(dy) >= 32 ? -Math.sign(dy) : 0
}
canvas.onlostpointercapture = (e) => {
  if (pointer?.id === e.pointerId) pointer = null
}

let view
const loading = $('#load-progress')
const picker = $('#slopes')
const trackLink = $('#track-link')
const track = new URLSearchParams(location.search).get('track')
const distance = (m) => m.toLocaleString('en-US') + ' m'
let current = {
  ride: 'board',
  slope: Object.hasOwn(destinations, track) ? track : 'ambre',
  run: Object.hasOwn(parks, track) ? 'freestyle' : 'freeride',
  weather: 'sunny',
  night: false,
}
let pending
if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname))
  for (const link of document.querySelectorAll('.back-menu')) link.href = 'http://127.0.0.1:8787/'
$('#records').onclick = () => openRecords(pending, null, refresh)
$('#finish-records').onclick = () => openRecords(current, finish, refreshFinish)
function refreshFinish() {
  if (state !== 'finished') return
  const best = bestFor(eventFor(current))
  $('#result').textContent =
    finish.summary +
    (best ? ' · Best ' + best.name + ' ' + formatBest(best, current.run) : '') +
    (finish.trick ? '\n' + finish.trick : '')
  const label = finish.receipt ? 'Records' : 'Save run & records'
  $('#finish-records').textContent = current.ghost ? label + ' · Ghost ' + current.ghost.name : label
}
function setup() {
  pending = { ...(match?.settings ?? current) }
  $('#close').hidden = !!match || !draw
  lobby(match)
  refresh()
  picker.showModal()
  picker.scrollTop = 0
  revealRoute()
  $('#start').focus({ preventScroll: true })
}
function revealRoute() {
  if (picker.open && tour[pending.slope]) {
    $('#routes [aria-pressed=true]').scrollIntoView({ block: 'nearest' })
  }
}
window.addEventListener('resize', revealRoute)
$('#slope').onclick = () => (match ? match.lobby() : setup())
$('#change-run').onclick = () => match?.lobby()
$('#close').onclick = () => picker.close()
picker.oncancel = (e) => {
  if (match || !draw) e.preventDefault()
}
picker.onclose = () => {
  if (state === 'paused' || state === 'finished') showTrack(current.slope)
}
let copyTimer
function showCopied(copied) {
  clearTimeout(copyTimer)
  trackLink.classList.toggle('copied', copied)
  trackLink.querySelector('span').textContent = copied ? 'Copied' : 'Copy link'
  if (copied) copyTimer = setTimeout(() => showCopied(false), 1800)
}
function showTrack(slope) {
  const href = '?track=' + slope
  if (trackLink.getAttribute('href') === href) return
  showCopied(false)
  // Keep the address bar in sync without adding a history entry per click.
  // Only the track goes in the shared link.
  const url = new URL(location.href)
  const previous = url.searchParams.get('track')
  if (previous !== slope && (previous !== null || trackLink.hasAttribute('href'))) {
    url.searchParams.set('track', slope)
    history.replaceState(history.state, '', url)
  }
  trackLink.href = href
  document.title = 'Alpenglow · ' + destinations[slope].name
}
trackLink.onclick = async (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  const href = trackLink.href
  const name = destinations[pending.slope].name
  try {
    await navigator.clipboard.writeText(href)
    if (href === trackLink.href) showCopied(true)
  } catch {
    window.prompt('Copy link to ' + name, href)
  }
}
for (const slope of Object.values(destinations)) {
  const button = document.createElement('button')
  button.dataset.slope = slope.id
  button.textContent = slope.name
  if (slope.resort || parks[slope.id]) {
    const location = document.createElement('span')
    if (slope.resort) {
      button.title = slope.resort + ' · ' + slope.country
      location.textContent = slope.resort + '\u00a0· ' + slope.country
    } else {
      location.textContent = slope.course.rails.length ? 'Rails, boxes & jumps' : 'One stadium jump'
    }
    const label = document.createElement('b')
    label.textContent = slope.name
    label.append(location)
    button.replaceChildren(label)
  }
  const length = document.createElement('small')
  length.textContent = distance(slope.finish)
  button.append(length)
  $('#routes').append(button)
}
const lastRoute = { originals: 'ambre', world: Object.keys(tour)[0], park: 'park' }
let mountainMode
function refresh() {
  const { slope, run, night, ride } = pending
  showTrack(slope)
  const collection = collectionFor(slope)
  const park = collection === 'park'
  const rails = !!parks[slope]?.course.rails.length
  $('#setup').classList.toggle('park', park)
  for (const button of picker.querySelectorAll('[data-ride=sled], [data-run=race], [data-run=freeride]')) {
    button.hidden = park
    button.disabled = park || (!!match && !match.host)
  }
  if (park) {
    $('#park-action').textContent = rails ? 'Rail slide' : 'Launch'
    $('#park-input').textContent = rails
      ? touch.matches
        ? 'Hold Slide · Tap Jump to pop'
        : 'Hold G · Tap Space to pop'
      : 'Tuck · Release at the lip'
    $('#park-air').textContent = touch.matches
      ? 'Drag to rotate · Lift to land'
      : 'Hold arrows · Release to land'
  } else mountainMode = { run, ride }
  lastRoute[collection] = slope
  for (const button of picker.querySelectorAll('[data-collection]')) {
    button.setAttribute('aria-pressed', String(button.dataset.collection === collection))
  }
  for (const button of $('#routes').children) {
    button.hidden = collectionFor(button.dataset.slope) !== collection
  }
  $('#routes').classList.toggle('world', Boolean(tour[slope]))
  $('#credits').hidden = !tour[slope]
  const image = collection !== 'originals' ? 'setup/' + slope : slope === 'ambre' ? 'peaks' : slope
  $('#ride-title').style.backgroundImage = 'url(setup/ride-' + ride + '.webp)'
  $('#terrain-title').style.backgroundImage = 'url(' + image + '.webp)'
  $('#mode-title').style.backgroundImage =
    'url(setup/' + (ride === 'board' ? '' : ride + '-') + run + '.webp)'
  $('#modes [data-run=freestyle] small').textContent = match
    ? 'Last down −' + latePointsPerSecond + ' pts/s'
    : rails
      ? 'Rails & jumps'
      : 'Tricks & jumps'
  $('#weather span').textContent = night ? 'Clear' : 'Sunny'
  $('#night').setAttribute('aria-pressed', String(night))
  for (const button of picker.querySelectorAll('[data-ride], [data-slope], [data-run], [data-weather]')) {
    const field = Object.keys(button.dataset)[0]
    button.setAttribute('aria-pressed', String(button.dataset[field] === pending[field]))
  }
  $('#setup .keys .steer').textContent = ride === 'sled' ? 'Steer' : 'Carve'
  $('#setup .keys i').textContent = ride === 'sled' ? 'Hop / throttle' : 'Jump / tuck'
  $('#setup .keys').classList.toggle('freestyle', run === 'freestyle' && !park)
  $('#setup .touch').textContent =
    run === 'freestyle' && !park
      ? 'Drag in air to rotate · Lift to land'
      : ride === 'sled'
        ? 'Drag to steer · Hold Gas to accelerate'
        : 'Drag to carve · Hold Jump to tuck'
  $('#records span').textContent = pending.ghost ? 'Ghost · ' + pending.ghost.name : 'Records'
  const best = bestFor(eventFor(pending))
  $('#best-name').textContent = best ? ' · ' + best.name : ''
  $('#record').textContent = best ? formatBest(best, run) : run === 'freestyle' ? '— pts' : '–:––.––'
}
$('#weather').onclick = $('.choices').onclick = (e) => {
  const button = e.target.closest('button')
  if (!button || button.disabled || (match && !match.host)) return
  if (button.dataset.collection) {
    const id = lastRoute[button.dataset.collection]
    if (pending.slope !== id) pending.ghost = null
    if (parks[id]) {
      pending.run = 'freestyle'
      if (pending.ride === 'sled') pending.ride = 'board'
    } else if (parks[pending.slope] && mountainMode) {
      pending.run = mountainMode.run
      if (mountainMode.ride === 'sled') pending.ride = 'sled'
    }
    pending.slope = id
    match?.choose(pending)
    refresh()
    revealRoute()
    return
  }
  if (button.id === 'night') pending.night = !pending.night
  else {
    const field = Object.keys(button.dataset)[0]
    if (field !== 'weather' && pending[field] !== button.dataset[field]) pending.ghost = null
    Object.assign(pending, button.dataset)
    if (field === 'ride' && mountainMode) mountainMode.ride = pending.ride
  }
  match?.choose(pending)
  refresh()
  if (button.dataset.slope) revealRoute()
}
function deduction(rider, net) {
  if (rider.mode === 'freestyle') return net < rider.points ? '−' + points(rider.points - net) + ' late' : ''
  const seconds = gatePenalty(rider)
  return seconds ? '+' + seconds + 's penalty' : ''
}

function updateScores(heat) {
  const { you, rival, gap, mark } = heat.standings()
  const freestyle = heat.me.mode === 'freestyle'
  const finished = heat.me.finished && heat.other.finished
  const digits = finished ? 3 : 2
  const format = freestyle ? (value) => value.toLocaleString('en-US') : (value) => clock(value, digits)
  $('#my-score').textContent = format(you)
  $('#rival-score').textContent = format(rival)
  $('#my-penalty').textContent = deduction(heat.me, you)
  $('#rival-penalty').textContent = deduction(heat.other, rival)
  $('#duel-mark').textContent = freestyle ? '' : finished ? 'Finish' : 'Split · ' + distance(Math.floor(mark))
  const amount = Math.abs(gap)
  const label = gap === 0 ? 'Level' : gap > 0 ? 'Ahead' : 'Behind'
  const difference = freestyle ? points(amount) : amount.toFixed(digits) + ' s'
  const delta = $('#duel-gap')
  if (delta.dataset.lead !== label) delta.dataset.lead = label
  delta.textContent = gap === 0 ? label : label + ' ' + difference
}

function matchOverlay() {
  const { phase, host, heat, connected } = match
  const finished = state === 'finished'
  const done = phase === 'finished'
  if (finished) {
    $('h1').textContent = done ? winner(r, heat.other) : 'Finished'
    updateScores(heat)
  } else if (state === 'paused') $('h1').textContent = connected ? 'Paused' : 'Reconnecting…'
  $('#go').disabled = !host || !connected || (finished && !done)
  if (finished && !done) {
    const left = Math.max(0, Math.round(r.course.finish - heat.other.s))
    $('#go span').textContent = left ? 'Rival · ' + distance(left) + ' left' : 'Waiting for result'
  } else $('#go span').textContent = !host ? 'Waiting for host' : finished ? 'Rematch' : 'Resume'
}

let noticeTimer
function notice(text = '') {
  const box = $('#room-notice')
  picker.append(box)
  box.textContent = text
  clearTimeout(noticeTimer)
  if (text) noticeTimer = setTimeout(() => (box.textContent = ''), 4000)
}
let loadingRound
function roomChanged() {
  const { phase, round, connected } = match
  if (phase === 'closed') {
    const reason = match.reason
    delete body.dataset.room
    match = null
    loadingRound = null
    draw = null
    $('#slope').disabled = $('#go').disabled = false
    $('#countdown').textContent = ''
    change('welcome')
    setup()
    notice(
      reason === 'left'
        ? ''
        : reason === 'host-left'
          ? 'The host left the room.'
          : 'Lost connection to the room.',
    )
    return
  }
  if (phase === 'lobby') {
    const returned = loadingRound != null
    loadingRound = null
    change('welcome')
    $('#countdown').textContent = ''
    if (!picker.open) setup()
    else {
      $('#close').hidden = true
      lobby(match)
      pending = { ...match.settings }
      refresh()
      revealRoute()
    }
    if (returned && !match.peer) notice('Your rival left. Share the code to ride again.')
    return
  }
  if (phase === 'loading') {
    if (loadingRound !== round) {
      loadingRound = round
      pending = { ...match.settings }
      loadRun(match)
    }
    return
  }
  $('#countdown').textContent = ''
  if (phase === 'paused' || (!connected && phase === 'running')) change('paused')
  else if (phase === 'finished') change('finished')
  else if (state === 'loading' || state === 'paused') change('countdown')
}
invitations(
  (room) => {
    match = new Match(room, pending, roomChanged)
    body.dataset.room = match.host ? 'host' : 'guest'
    $('#slope').disabled = !match.host
    notice()
    match.open()
  },
  () => match?.room.leave(),
)
addEventListener('pagehide', () => match?.room.leave())

$('#start').onclick = () => (match ? match.start() : loadRun())
async function loadRun(session) {
  picker.close()
  audio.wake()
  const multiplayer = !!session
  const round = session?.round
  const canceled = () =>
    multiplayer && (session !== match || round !== session.round || session.phase !== 'loading')
  const reuse =
    draw &&
    pairView === multiplayer &&
    ['slope', 'run', 'ride', 'weather', 'night'].every((k) => current[k] === pending[k])
  if (reuse && !multiplayer) {
    current = pending
    return ride(true)
  }
  const { run: mode, slope: id, weather, night, ride: equipment } = pending
  if (!reuse) draw = null
  change('loading')
  loading.value = 0
  const slope = destinations[id]
  $('#loading span').textContent = slope.name
  try {
    const terrain = tour[id] ? 2 : 0
    loading.max = 12
    const next = start(mode, reuse ? r.course : await courseFor(id, mode), equipment)
    if (canceled()) return
    const heat = multiplayer ? new Heat(session.host, next) : null
    if (!view) {
      view = createView(canvas)
      const option = $('#resolution input[value="' + view.getResolution().mode + '"]')
      if (option) option.checked = true
      else view.setResolution('auto')
    }
    // A canceled room can finish loading after the picker is back. Publish
    // the renderer and both riders together only once the first frame is ready.
    const render = reuse
      ? draw
      : await view.load(
          next.course,
          ({ completed, total }) => {
            if (canceled()) return
            // Reserve two steps for course geometry and the first frame.
            loading.max = terrain + total + 2
            loading.value = terrain + completed
          },
          weather,
          night,
          equipment,
          multiplayer,
        )
    if (canceled()) return
    loading.value = loading.max - 1
    await new Promise(requestAnimationFrame)
    if (canceled()) return
    const renderer = render(next, elapsed, 0, false, null, heat?.other)
    loading.value = loading.max
    await new Promise(requestAnimationFrame)
    if (canceled()) return
    draw = render
    pairView = multiplayer
    r = next
    body.dataset.mode = renderer
    body.dataset.run = mode
    body.dataset.slope = id
    $('#slope b').textContent = slope.name
    $('#distance').textContent = distance(slope.finish)
    current = pending
    body.dataset.ride = equipment
    const sled = equipment === 'sled'
    $('main .steer').textContent = sled ? 'Steer' : 'Carve'
    $('#grab').textContent = sled ? 'Hands off' : 'Grab'
    $('.grab-hint i').textContent = sled ? 'No-hander' : next.course.rails?.length ? 'Grab / slide' : 'Grab'
    $('main .keys i').textContent = sled
      ? 'Tap to hop · Hold for throttle'
      : 'Tap to hop · Hold to tuck · Release at the lip'
    $('main .touch').textContent = sled
      ? 'Drag to steer · Pull down to brake · Hold Gas to accelerate'
      : 'Drag to carve · Pull down to brake · Hold Jump to tuck · Release at the lip'
    body.dataset.weather = weather
    body.dataset.night = String(night)
    $('#conditions').textContent =
      mode + ' · ' + (night ? 'Night' + (weather === 'sunny' ? '' : ' · ' + weather) : weather)
    canvas.setAttribute('aria-label', 'Descent on ' + slope.name)
    $('#objective').textContent = {
      freeride:
        (next.course.closedLoop ? 'Take Raccourci into Combe de Caron.' : slope.hint) ??
        {
          ambre: 'Link carves and close calls for speed.',
          cape: sled ? 'Hold the throttle over the rollers.' : 'Tuck over two rollers. Pop off the third.',
          birch: 'Carve through the trees to the frozen lake.',
          gorge: 'Ride the banks to carry speed through bends.',
          bell: 'Take the lit jumps or follow the winding piste.',
        }[id],
      freestyle: matchMedia('(pointer:coarse)').matches
        ? 'Drag and hold to spin or flip. Lift to land.'
        : 'Hold ← → to spin or ↑ ↓ to flip. Release to land.',
      race: 'Each miss adds ' + gateSeconds + 's at the next clean gate or finish.',
    }[mode]
    accumulator = 0
    if (multiplayer) {
      $('#loading span').textContent = 'Waiting for rival'
      session.loaded(heat)
    } else change('riding')
  } catch (error) {
    if (canceled()) return
    console.error(error)
    if (multiplayer) {
      session.room.leave()
      notice('Couldn’t load the mountain. Try again.')
      return
    }
    $('#loading').hidden = true
    $('#error').hidden = false
  }
}
function readControls() {
  const back = held('ArrowDown', 'KeyS')
  const heldSpin = Number(held('ArrowRight', 'KeyD')) - Number(held('ArrowLeft', 'KeyA'))
  const heldFlip = Number(held('ArrowUp', 'KeyW')) - Number(back)
  return {
    turn: pointer?.turn ?? heldSpin,
    spin: heldSpin || pointer?.spin || Number(held('KeyX') || spinFinger != null),
    flip: heldFlip || pointer?.flip || 0,
    brake: (back || !!pointer?.brake) && !r.air,
    jump,
    switchStance,
    tuck: preload != null,
    drift: held('ShiftLeft', 'ShiftRight'),
    grab: grab || held('KeyG') || grabShifts.size > 0,
  }
}
function afterTick() {
  // Keep the hold through natural air. Give the rider a moment to
  // stand up on landing without springing straight back off the snow.
  if (preload && r.air) preload.readyAt = r.time + 0.25
  if (r.air || r.rail) soloShift = null
  else if (grabShifts.size) grabShifts.clear()
  switchStance = false
  jump = false
}
function run() {
  function frame(now) {
    if (picker.open || state === 'loading' || !draw) return requestAnimationFrame(frame)
    const delta = clamp((now - last) / 1000, 0, 0.1)
    last = now
    const brake = held('ArrowDown', 'KeyS') || !!pointer?.brake
    const before = r.hits
    let other
    if (match) {
      if (match.phase === 'running' && match.connected) {
        const countdown = match.countdown
        if (!countdown && state === 'countdown') change(r.finished ? 'finished' : 'riding')
        $('#countdown').textContent = countdown || (match.room.now() - match.at < 590 ? 'Go!' : '')
        match.frame(readControls, afterTick)
      }
      other = match.heat.opponent()
      if (active()) updateScores(match.heat)
      if (state === 'finished' && match.phase !== 'finished') matchOverlay()
    } else if (active()) {
      accumulator += delta
      while (accumulator >= dt) {
        advance(r, readControls())
        capture(r)
        afterTick()
        accumulator -= dt
      }
    }
    if (active()) {
      audio.update(r, brake, before !== r.hits)
      updateStats()
      if (r.finished) change('finished')
    } else if (state === 'finished' && !match) {
      accumulator += delta
      while (accumulator >= dt) {
        coast(r)
        accumulator -= dt
      }
    }
    if (state !== 'paused') elapsed += delta
    const mode = draw(r, elapsed, state === 'paused' ? 0 : delta, brake, current.ghost, other, active())
    if (body.dataset.mode !== mode) body.dataset.mode = mode
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

setup()
// The final font can wrap a resort name onto another line on small screens.
document.fonts.ready.then(revealRoute)
run()
