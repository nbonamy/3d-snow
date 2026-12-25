import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { build, preview } from 'vite'
import { Heat, winner } from '../src/duel.js'
import { start } from '../src/run.js'
import { mockAnalytics } from './mock-analytics.js'

// No game hooks. Steer from the input and state already visible on the
// WebSocket, so the exact same check can run on a published game.
const live = process.argv.includes('--live')
const outDir = '.check/multiplayer'
await mkdir(outDir, { recursive: true })
let server
if (!live) {
  await build({ logLevel: 'warn', base: './', build: { outDir: outDir + '/build' } })
  server = await preview({ build: { outDir: outDir + '/build' }, preview: { host: '127.0.0.1', port: 0 } })
}
const url = server?.resolvedUrls.local[0] ?? 'https://games.bonamy.fr/alpenglow/'
const browser = await chromium.launch({
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const host = await browser.newPage({ viewport: { width: 1080, height: 690 } })
const guest = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
const both = (fn) => Promise.all([host, guest].map(fn))
const runs = await both(mockAnalytics)
const shot = (page, id) => page.screenshot({ path: outDir + '/' + id + '.jpg', quality: 94 })
const state = (name, timeout = 20000) =>
  both((p) => p.waitForSelector('body[data-state=' + name + ']', { timeout }))
const errors = []
const line = new Heat(true, start('race'))
const updates = [[], []]
const received = [0, 0]
const rtt = [[], []]
let result, freestyleResult

async function observe(page, i) {
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (req.url().includes('/api/v1')) errors.push('Unexpected arcade request')
  })
  // Keep the game socket available to test a mid-run interruption.
  await page.addInitScript(() => {
    window.WebSocket = class extends WebSocket {
      constructor(...args) {
        super(...args)
        if (this.url.endsWith('/api/realtime')) window.gameSocket = this
      }
    }
  })
  let last = 0,
    ping
  page.on('websocket', (socket) => {
    if (!socket.url().endsWith('/api/realtime')) return
    socket.on('framereceived', ({ payload }) => {
      const packet = JSON.parse(payload)
      if (packet.type === 'pong' && ping) rtt[i].push(performance.now() - ping)
      const data = packet.data ?? packet.body?.data
      if (data?.round === 1 && data.tick !== 0 && (data.phase === 'running' || data.action === 'input'))
        received[i]++
    })
    socket.on('framesent', ({ payload }) => {
      const packet = JSON.parse(payload)
      if (packet.type === 'ping') ping = performance.now()
      const data = packet.body?.data
      if (data?.round === 2 && data.phase === 'finished') freestyleResult = data
      if (data?.round !== 1) return
      if (data.phase === 'finished') result = data
      if (data.phase !== 'running' && data.action !== 'input') return
      if (data.tick === 0) return
      updates[i].push({ at: performance.now(), size: payload.length })
      if (i) {
        line.tick = data.from + data.keys.length
        line.accept(data)
      }
      const r = i ? line.other : data.leader
      if (updates[i].length % 400 === 0)
        console.log(
          i ? 'Guest' : 'Host',
          Math.round(r.s) + ' m',
          r.finished ? 'finished' : 'riding',
          i ? 'unconfirmed ticks ' + data.keys.length : 'guest tick ' + data.ack,
        )
      const aim =
        line.me.course.centre(r.s + 13) - r.x - Math.max(r.speed, 12) * (r.heading * 0.65 + r.turn * 0.12)
      const turn = r.finished || r.air ? 0 : -r.blocked || (Math.abs(aim) > 1.65 ? Math.sign(aim) : 0)
      if (last === turn) return
      const key = (x) => (x < 0 ? 'ArrowLeft' : 'ArrowRight')
      if (last) page.keyboard.up(key(last)).catch((e) => errors.push(e.message))
      if (turn) page.keyboard.down(key(turn)).catch((e) => errors.push(e.message))
      last = turn
    })
  })
  await page.goto(url)
  await page.waitForSelector('#slopes[open]')
  if (i) await page.tap('#multiplayer')
  else await page.locator('#multiplayer').press('Enter')
}
try {
  await both(observe)
  await host.click('#create-game')
  await host.waitForSelector('body[data-room=host]')
  const code = await host.textContent('#room-code')
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/)
  assert.ok(await host.isDisabled('#start'))
  await guest.fill('#invite-code', 'AA')
  await guest.tap('#join-game button')
  assert.match(await guest.textContent('#room-error'), /six/)
  await guest.fill('#invite-code', code.toLowerCase())
  await guest.tap('#join-game button')
  await host.waitForSelector('#start:enabled')
  await host.click('[data-run=race]')
  await guest.waitForSelector('[data-run=race][aria-pressed=true]')
  for (const s of [
    '#start', '[data-ride=sled]', '[data-collection=world]', '[data-run=freestyle]', '[data-weather=snow]', '#night',
  ])
    assert.ok(await guest.isDisabled(s))
  await both((p, i) => shot(p, 'lobby-' + i))
  await host.click('#start')
  await state('countdown')
  for (const events of runs) assert.deepEqual(await events(), ['alpenglow'])
  await both((p, i) => shot(p, 'start-' + i))
  await state('riding')
  await host.waitForTimeout(1400)
  await both(async (p, i) => {
    assert.ok(await p.isVisible('#rival-score'))
    assert.match(await p.textContent('#rival-score'), /^\d+:\d{2}\.\d{2}$/)
    const size = (selector) => p.locator(selector).evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
    assert.ok((await size('#rival-score')) >= 26)
    assert.equal(await size('#rival-score'), await size('#my-score'))
    assert.match(await p.textContent('#duel-gap'), /Level|Ahead|Behind/)
    await shot(p, 'race-' + i)
  })
  await state('finished', 110000)
  await host.waitForSelector('#go:enabled')
  // A local finish is immediate. The verdict arrives over the relay.
  await guest.waitForFunction(() => document.querySelector('h1').textContent !== 'Finished', null, {
    timeout: 5000,
  })
  assert.ok(result?.leader.finished && result.guest.finished)
  assert.equal(await host.textContent('h1'), winner(result.leader, result.guest))
  assert.equal(await guest.textContent('h1'), winner(result.guest, result.leader))
  const times = await both((p) => p.textContent('#result'))
  const values = times.map((text) => text.match(/\d+:\d+\.\d{3}/g))
  assert.equal(values[0].length, 2)
  assert.deepEqual(values[0], values[1].reverse())
  for (const [i, rider] of [result.leader, result.guest].entries()) {
    const seconds = 2 * (rider.next - rider.hits)
    assert.equal(rider.pendingGates, 0)
    assert.equal(
      await host.textContent(i ? '#rival-penalty' : '#my-penalty'),
      seconds ? '+' + seconds + 's penalty' : '',
    )
    assert.equal(
      await guest.textContent(i ? '#my-penalty' : '#rival-penalty'),
      seconds ? '+' + seconds + 's penalty' : '',
    )
  }
  const gaps = await both((p) => p.textContent('#duel-gap'))
  const ms = (time) => {
    const [minutes, seconds, thousandths] = time.split(/[:.]/).map(Number)
    return 60000 * minutes + 1000 * seconds + thousandths
  }
  const gap = ms(values[0][1]) - ms(values[0][0])
  const margin = (Math.abs(gap) / 1000).toFixed(3) + ' s'
  assert.deepEqual(
    gaps,
    gap === 0
      ? ['Level', 'Level']
      : [(gap > 0 ? 'Ahead ' : 'Behind ') + margin, (gap < 0 ? 'Ahead ' : 'Behind ') + margin],
  )
  console.log('Same race outcome', times)
  for (const [i, sent] of updates.entries()) {
    const seconds = (sent.at(-1).at - sent[0].at) / 1000
    const hz = (sent.length - 1) / seconds
    const kb = sent.reduce((sum, s) => sum + s.size, 0) / 1000 / seconds
    const median = rtt[i].sort((a, b) => a - b)[Math.floor(rtt[i].length / 2)]
    console.log(
      i ? 'Guest' : 'Host',
      hz.toFixed(1) + ' Hz',
      kb.toFixed(1) + ' kB/s',
      Math.round(median) + ' ms RTT',
      sent.length + ' sent',
      received[1 - i] + ' received',
    )
    assert.ok(hz >= 15 && hz <= 21)
    assert.ok(received[1 - i] >= sent.length - 12)
  }
  await both((p, i) => shot(p, 'finish-' + i))
  // A last steering input may land just after the finish. Only an
  // intentional rematch should discard the results on both devices.
  await host.keyboard.press('ArrowRight')
  assert.equal(await host.getAttribute('body', 'data-state'), 'finished')
  const change = host.getByRole('button', { name: 'Change run' })
  assert.ok(await change.isVisible())
  assert.ok(await guest.isHidden('#change-run'))
  await change.press('Enter')
  await both(async (p, i) => {
    await p.waitForSelector('#slopes[open]')
    assert.equal(await p.textContent('#room-code'), code)
    assert.equal(await p.isDisabled('#start'), !!i)
  })
  // Bank a grab for the guest, then brake on the runout so the host
  // overtakes on points while already watching from the finish screen.
  await host.click('[data-run=freestyle]')
  await host.click('#start')
  await state('riding')
  await guest.keyboard.press('ShiftRight')
  await guest.waitForFunction(() => document.querySelector('#stance').textContent === 'Switch')
  assert.equal(await guest.textContent('#my-score'), '0')
  // The host must score a guest's held Shift across the first takeoff.
  await guest.keyboard.down('ShiftLeft')
  await guest.waitForFunction(() => /grab/i.test(document.querySelector('#move').textContent))
  await guest.keyboard.up('ShiftLeft')
  await guest.waitForSelector('#duel-gap[data-lead=Ahead]')
  const banked = Number(await guest.textContent('#my-score'))
  assert.ok(banked > 0)
  assert.equal(await guest.textContent('#move'), 'Switch Grab')
  assert.ok(await guest.isHidden('#perfect'))
  assert.equal(await guest.textContent('#callout.banked #award'), '+' + banked + ' pts')
  assert.ok(await host.isHidden('#callout.banked'))
  const toast = await guest.locator('#callout.banked').boundingBox()
  const scores = await guest.locator('#duel-scores').boundingBox()
  assert.ok(toast.y > scores.y + scores.height)
  assert.equal(toast.x + toast.width / 2, guest.viewportSize().width / 2)
  await shot(guest, 'grab')
  // An empty second jump breaks only the guest's multiplier.
  await guest.waitForSelector('#callout.lost')
  assert.equal(await guest.textContent('#move'), 'No trick')
  assert.equal(await guest.textContent('#award'), '×1.25')
  assert.equal(await guest.textContent('#my-score'), String(banked))
  assert.ok(await host.isHidden('#callout.lost'))
  await guest.waitForSelector('#score-snow')
  await shot(guest, 'no-trick')
  await guest.waitForFunction(
    () => Number(document.querySelector('#progress').style.transform.slice(7, -1)) >= 0.935,
    null,
    { timeout: 80000 },
  )
  await guest.keyboard.down('ArrowDown')
  await host.waitForSelector('body[data-state=finished] #rival-penalty:not(:empty)')
  await guest.waitForSelector('body[data-state=riding] #my-penalty:not(:empty)')
  assert.match(await guest.textContent('#penalty'), /100 pts\/s/)
  assert.equal(await guest.textContent('#rival-penalty'), '')
  const after = Number(await guest.textContent('#my-score'))
  assert.ok(after < banked)
  await both((p, i) => shot(p, 'late-' + i))
  await host.waitForSelector('#duel-gap[data-lead=Ahead]')
  await guest.waitForSelector('#duel-gap[data-lead=Behind]')
  await state('finished')
  await guest.keyboard.up('ArrowDown')
  await host.waitForSelector('#go:enabled')
  await guest.getByRole('heading', { name: 'Rival wins' }).waitFor()
  assert.equal(await host.textContent('h1'), 'You win')
  const { leader, guest: second } = freestyleResult
  assert.equal(second.backwards, true)
  assert.equal(second.bestTrick.name, 'Switch Grab')
  const penalty = Math.round(Math.round((second.time - leader.time) * 1000) / 10)
  assert.equal(second.points, banked)
  assert.ok(penalty > banked)
  await both(async (p, i) => {
    assert.equal(await p.textContent(i ? '#my-score' : '#rival-score'), String(banked - penalty))
    assert.equal(
      await p.textContent(i ? '#my-penalty' : '#rival-penalty'),
      '−' + penalty.toLocaleString('en-US') + ' pts late',
    )
    assert.equal(await p.textContent('#duel-gap'), (i ? 'Behind ' : 'Ahead ') + (penalty - banked) + ' pts')
    await shot(p, 'late-finish-' + i)
  })
  console.log('Late finish changed the winner on both devices', { banked, penalty })
  await change.click()
  await both((p) => p.waitForSelector('#slopes[open]'))
  await host.click('[data-collection=world]')
  await host.click('[data-slope=hirafu]')
  await host.click('[data-ride=skis]')
  await host.click('[data-run=freestyle]')
  await host.click('[data-weather=snow]')
  await host.click('#night')
  await guest.waitForSelector('#night[aria-pressed=true]')
  assert.ok(await guest.isVisible('#weather [data-weather=snow][aria-pressed=true]'))
  await host.click('#start')
  await state('countdown', 40000)
  await both((p, i) => shot(p, 'ski-' + i))
  await state('riding')
  await both(async (p) => {
    for (const [key, value] of Object.entries({
      slope: 'hirafu',
      ride: 'skis',
      run: 'freestyle',
      weather: 'snow',
      night: 'true',
    }))
      assert.equal(await p.getAttribute('body', 'data-' + key), value)
  })
  await both(async (p) => {
    assert.equal(await p.textContent('#rival-score'), '0')
    assert.equal(await p.textContent('#my-penalty'), '')
    assert.equal(await p.textContent('#rival-penalty'), '')
    assert.equal(await p.textContent('#duel-gap'), 'Level')
  })
  // The straight line off Hirafu's first ramp gives both skiers air.
  // The host's perfect 180 + grab counts for both players only at touchdown.
  await host.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX' })))
  await host.keyboard.down('g')
  await host.waitForFunction(() => /grab/i.test(document.querySelector('#move').textContent))
  assert.ok(await host.isHidden('#callout.banked'))
  assert.equal(await host.textContent('#my-score'), '0')
  assert.equal(await guest.textContent('#rival-score'), '0')
  await host.keyboard.up('g')
  // Release on the frame that shows the angle. A Playwright round trip
  // can cost another 10 degrees before the skier even starts to coast.
  await host.waitForFunction(() => {
    if (parseInt(document.querySelector('#move').textContent) >= 166) {
      return dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyX' }))
    }
  })
  await host.waitForSelector('#duel-gap[data-lead=Ahead]')
  await guest.waitForSelector('#duel-gap[data-lead=Behind]')
  const earned = await host.textContent('#my-score')
  assert.ok(Number(earned.replaceAll(',', '')) > 0)
  assert.equal(await host.textContent('#move'), '180 + Mute grab')
  assert.ok(await host.isVisible('#perfect'))
  assert.ok(await guest.isHidden('#perfect'))
  assert.equal(await host.textContent('#award'), '+' + earned + ' pts')
  assert.equal(await guest.textContent('#rival-score'), earned)
  assert.equal(await host.textContent('#duel-gap'), 'Ahead ' + earned + ' pts')
  assert.equal(await guest.textContent('#duel-gap'), 'Behind ' + earned + ' pts')
  await both((p, i) => shot(p, 'freestyle-' + i))
  console.log('Both riders see the perfect 180 + grab worth', earned, 'points')
  await guest.evaluate(() => gameSocket.close(3001, 'test interruption'))
  await state('paused')
  await host.waitForSelector('#go:enabled')
  // The host can resume while the guest is adjusting their own settings.
  if (!live) {
    await guest.tap('#open-settings')
    await guest.waitForSelector('#settings[open]')
  }
  await host.click('#go')
  await state('riding')
  assert.ok(await guest.isHidden('#settings[open]'))
  await guest.tap('#pause')
  await state('paused')
  assert.ok(await guest.isDisabled('#go'))
  await host.keyboard.press('ArrowLeft')
  assert.equal(await host.getAttribute('body', 'data-state'), 'paused')
  await host.click('#slope')
  await both((p) => p.waitForSelector('#slopes[open]'))
  for (const events of runs) {
    assert.deepEqual(await events(), [
      'alpenglow',
      { mode: 'race', multiplayer: true },
      'finish',
      { mode: 'freestyle', multiplayer: true },
      'finish',
      { mode: 'freestyle', multiplayer: true },
      'pause', 'resume', 'pause', 'quit',
    ])
  }
  console.log('Change run in the same room, reconnect and shared pause passed')
  await host.click('[data-collection=originals]')
  await host.click('[data-ride=sled]')
  await host.click('[data-run=freeride]')
  await host.click('[data-weather=sunny]')
  await host.click('#night')
  await host.click('#start')
  await state('countdown', 40000)
  await both((p, i) => shot(p, 'sled-' + i))
  await state('riding')
  await guest.tap('#jump')
  await host.waitForTimeout(500)
  await host.keyboard.press('Escape')
  await state('paused')
  await host.click('#exit-room')
  await both((p) => p.waitForSelector('#slopes[open]'))
  await both(async (p) => {
    assert.equal(await p.getAttribute('body', 'data-room'), null)
    assert.ok(await p.isEnabled('#start'))
    assert.ok(await p.isVisible('#records'))
  })
  console.log('World Tour, Night, snow, skis, snowmobile and return to solo passed')
  if (!live) {
    // Leave while the snow texture is in flight. Once released, the canceled
    // pair renderer must never be reused by an immediate solo run.
    await both(async (p) => {
      await p.reload()
      await p.click('#multiplayer')
    })
    await host.click('#create-game')
    await host.waitForSelector('body[data-room=host]')
    await guest.fill('#invite-code', await host.textContent('#room-code'))
    await guest.tap('#join-game button')
    await host.waitForSelector('#start:enabled')
    const { promise, resolve } = Promise.withResolvers()
    await host.route(
      '**/powder.webp',
      async (route) => {
        await promise
        await route.continue()
      },
      { times: 1 },
    )
    const request = host.waitForRequest('**/powder.webp')
    await host.click('#start')
    await request
    await host.click('#cancel-load')
    await both((p) => p.waitForSelector('#slopes[open]'))
    resolve()
    for (const events of runs) assert.deepEqual(await events(), ['alpenglow'])
    await host.waitForTimeout(2000)
    await host.click('#start')
    await host.waitForSelector('body[data-state=riding]')
    await host.waitForFunction(() => document.querySelector('time').textContent !== '0:00.00')
    console.log('Canceled room load followed by a solo run passed')
  }
  assert.deepEqual(errors, [])
} catch (error) {
  console.error('Browser errors', errors)
  await both((p, i) => shot(p, 'failure-' + i))
  throw error
} finally {
  await browser.close()
  await server?.close()
}
