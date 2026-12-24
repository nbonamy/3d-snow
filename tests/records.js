import { driverBuild, steerToFinish } from './driving.js'
import { mockAnalytics } from './mock-analytics.js'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { build, preview } from 'vite'

// Use a fresh browser identity and the local Vite proxy only.
await mkdir('.check', { recursive: true })
await build(driverBuild)
const server = await preview({ build: driverBuild.build, preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const url = server.resolvedUrls.local[0]
const errors = []
const desktop = await browser.newPage({ viewport: { width: 1100, height: 700 } })
const capture = (p, name) => p.screenshot({ path: '.check/arcade-' + name + '.jpg', quality: 90 })
async function backToGames(page, touch = false) {
  const link = page.getByRole('link', { name: 'Back to game selection' })
  const box = await link.boundingBox()
  assert.ok(box && box.x >= 0 && box.x < 64 && box.y >= 0 && box.y < 40)
  if (touch) await link.tap()
  else await link.press('Enter')
  await page.waitForURL('http://127.0.0.1:8787/')
  assert.match(await page.title(), /3D Games/)
}
async function load(p) {
  p.on('pageerror', (e) => errors.push(e.message))
  await p.route('**/*', (route) => {
    const target = new URL(route.request().url())
    return target.hostname === '127.0.0.1' ? route.continue() : route.abort()
  })
  await mockAnalytics(p)
  await p.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    const start = performance.now()
    window.requestAnimationFrame = (cb) => raf((t) => cb(start + (t - start) * 8))
  })
  await p.goto(url)
  await p.waitForSelector('#slopes[open]')
}
try {
  const submitted = []
  let downloads = 0
  let resumeSave
  const delayedRetry = new Promise((resolve) => {
    resumeSave = resolve
  })
  await load(desktop)
  await desktop.route('**/api/v1?*', async (route) => {
    const target = new URL(route.request().url())
    if (target.origin !== new URL(url).origin) return route.abort()
    const action = target.searchParams.get('action')
    if (action === 'submit') {
      submitted.push(route.request().postDataJSON())
      if (submitted.length === 2) await delayedRetry
      if (submitted.length === 1) {
        // Simulate losing the response after the server committed the run.
        const first = await route.fetch({ maxRedirects: 0 })
        if (first.status() !== 201) errors.push('First save status ' + first.status())
        return route.abort()
      }
    }
    if (action === 'ghost') downloads++
    return route.continue()
  })
  await desktop.click('button[data-run=race]')
  await desktop.waitForTimeout(300)
  await capture(desktop, 'setup')
  await desktop.click('#start')
  await steerToFinish(desktop)
  await desktop.waitForFunction(() => document.querySelector('#penalty').textContent.endsWith('pending'))
  await capture(desktop, 'miss')
  await desktop.waitForFunction(() => document.querySelector('#penalty').textContent.endsWith('penalty'))
  await capture(desktop, 'settled')
  await desktop.waitForSelector('body[data-state=finished]', { timeout: 65000 })
  const saved = (board) =>
    desktop.evaluate((id) => JSON.parse(localStorage.getItem('alpenglow.best.' + id)), board)
  assert.equal(await saved('ambre-race-board'), null)
  assert.equal(await desktop.evaluate(() => localStorage.getItem('ambre-best-race')), null)
  assert.equal(submitted.length, 0)
  await desktop.waitForSelector('#arcade.celebrating[open]')
  assert.equal(await desktop.evaluate(() => document.activeElement.id), 'initials')
  assert.equal(await desktop.textContent('#done'), 'Skip')
  const [minutes, seconds] = (await desktop.textContent('#record-value')).split(':')
  const value = Math.round((Number(minutes) * 60 + Number(seconds)) * 1000)
  assert.ok(value > 30000)
  assert.ok(await desktop.isDisabled('#post-run button'))
  await desktop.keyboard.type('x1')
  await desktop.keyboard.press('Enter')
  assert.equal(await saved('ambre-race-board'), null)
  assert.equal(submitted.length, 0)
  await desktop.locator('#initials').fill('')
  await desktop.waitForTimeout(500)
  await capture(desktop, 'finish')
  await desktop.keyboard.type('x1r')
  assert.equal(await desktop.inputValue('#initials'), 'X1R')
  await desktop.keyboard.press('Enter')
  await desktop.waitForFunction(() => document.querySelector('#post-run button').textContent === 'Retry')
  assert.deepEqual(await saved('ambre-race-board'), { name: 'X1R', value })
  assert.equal(await desktop.textContent('#done'), 'Close')
  await desktop.click('#post-run button')
  await desktop.keyboard.press('Escape')
  await desktop.click('#finish-records')
  assert.equal(await desktop.textContent('#post-run button'), 'Saving…')
  resumeSave()
  await desktop.waitForSelector('#post-run[hidden]', { state: 'attached' })
  assert.equal(submitted.length, 2)
  assert.deepEqual(submitted[0], submitted[1])
  const run = submitted[0]
  assert.equal(run.game, 'alpenglow')
  assert.equal(run.board, 'ambre-race-board')
  assert.equal(run.metric, 'time')
  assert.equal(run.value, value)
  assert.ok(run.ghost.frames.every((frame) => frame.length === 16))
  assert.ok(run.ghost.frames.some((frame) => Math.abs(frame[7]) > 0.1))
  assert.deepEqual(await saved('ambre-race-board'), { name: 'X1R', value })
  const [, hits, gates] = (await desktop.textContent('#result')).match(/(\d+)\/(\d+) gates/)
  assert.ok(Number(hits) < Number(gates))
  assert.equal(run.value, run.ghost.frames.at(-1)[0] + (gates - hits) * 2000)
  console.log('Race stored with penalties, one retry', run.value, 'ms', run.ghost.frames.length, 'frames')
  await desktop.click('[data-scope=mine]')
  await desktop.waitForSelector('#scores .mine button')
  assert.equal(await desktop.locator('#scores li').count(), 1)
  assert.equal(downloads, 0)
  await capture(desktop, 'mine')
  await desktop.click('#scores .mine button')
  await desktop.waitForSelector('#remove-ghost')
  assert.equal(downloads, 1)
  assert.equal(await desktop.getAttribute('#scores .mine button', 'aria-pressed'), 'true')
  await desktop.click('#done')
  await desktop.click('#go')
  await desktop.waitForSelector('#ghost-gap')
  await desktop.keyboard.down('ArrowDown')
  await desktop.waitForFunction(
    () => Number(document.querySelector('#progress').style.transform.slice(7, -1)) > 0.014,
  )
  await desktop.keyboard.up('ArrowDown')
  await capture(desktop, 'offset')
  await desktop.waitForFunction(
    () => Number(document.querySelector('#progress').style.transform.slice(7, -1)) > 0.12,
  )
  await capture(desktop, 'replay')
  await desktop.keyboard.press('Escape')
  const gap = await desktop.textContent('#ghost-gap')
  await desktop.waitForTimeout(140)
  assert.equal(await desktop.textContent('#ghost-gap'), gap)
  await capture(desktop, 'pause')
  await desktop.click('#slope')
  assert.match(await desktop.textContent('#best-name'), /X1R/)
  await desktop.click('button[data-ride=skis]')
  await desktop.click('#records')
  await desktop.click('[data-scope=mine]')
  await desktop.waitForFunction(() =>
    document.querySelector('#board-status').textContent.includes('No saved runs'),
  )
  assert.ok(await desktop.isHidden('#remove-ghost'))
  await desktop.keyboard.press('Escape')
  await desktop.click('#close')
  await desktop.keyboard.press('r')
  await desktop.waitForSelector('#ghost-gap')
  await desktop.keyboard.press('Escape')
  await backToGames(desktop)
  await desktop.goto(url)
  await backToGames(desktop)
  console.log('Mine, ghost, restart, board separation and keyboard navigation passed')

  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  await load(phone)
  await phone.tap('button[data-run=race]')
  await phone.tap('#records')
  await phone.waitForSelector('#scores li')
  assert.equal(await phone.locator('#scores .mine').count(), 0)
  await capture(phone, 'touch')
  await phone.tap('[data-scope=mine]')
  await phone.waitForFunction(() =>
    document.querySelector('#board-status').textContent.includes('No saved runs'),
  )
  await phone.tap('[data-scope=all]')
  // Replay a server response from the position-only format on a second device.
  let legacyReplay = false
  await phone.route('**/api/v1?action=ghost*', async (route) => {
    const response = await route.fetch({ maxRedirects: 0 })
    const json = await response.json()
    json.ghost.frames = json.ghost.frames.map((frame) => frame.slice(0, 4))
    legacyReplay = true
    await route.fulfill({ response, json })
  })
  await phone.tap('#scores li button')
  await phone.waitForSelector('#remove-ghost')
  assert.ok(legacyReplay)
  await phone.tap('#done')
  await phone.evaluate(() => localStorage.setItem('3d-games.name.v1', 'OLD'))
  await phone.tap('#start')
  await phone.waitForSelector('#ghost-gap')
  await steerToFinish(phone)
  await phone.waitForSelector('#arcade.celebrating[open]', { timeout: 65000 })
  assert.equal(await phone.inputValue('#initials'), 'OLD')
  await phone.keyboard.type('a7z')
  assert.equal(await phone.inputValue('#initials'), 'A7Z')
  await phone.waitForTimeout(500)
  await capture(phone, 'touch-best')
  await phone.tap('#post-run button')
  await phone.waitForSelector('#post-run[hidden]', { state: 'attached' })
  assert.equal(await phone.textContent('#records-title'), 'Records')
  assert.equal(await phone.evaluate(() => localStorage.getItem('3d-games.name.v1')), 'A7Z')
  await phone.tap('[data-scope=mine]')
  await phone.waitForSelector('#scores .mine')
  assert.match(await phone.textContent('#scores .mine'), /A7Z/)
  await phone.tap('#done')
  await phone.tap('#go')
  // Deliberately lose time on the replay to keep the first best.
  await phone.keyboard.down('ArrowDown')
  await steerToFinish(phone)
  await phone.waitForFunction(
    () => Number(document.querySelector('#progress').style.transform.slice(7, -1)) > 0.07,
  )
  await phone.keyboard.up('ArrowDown')
  await phone.waitForSelector('body[data-state=finished]', { timeout: 65000 })
  assert.ok(await phone.isHidden('#arcade'))
  await phone.tap('#go')
  await phone.tap('#pause')
  await capture(phone, 'touch-pause')
  await backToGames(phone, true)
  await phone.goto(url)
  await backToGames(phone, true)
  console.log('Independent browser, touch replay and navigation passed')
  let offline = true
  await desktop.route('**/api/**', (route) => (offline ? route.abort() : route.fallback()))
  await desktop.goto(url)
  await desktop.click('button[data-ride=skis]')
  await desktop.click('button[data-run=freestyle]')
  await desktop.click('#records')
  await desktop.waitForSelector('#board-status button')
  await desktop.click('#done')
  await desktop.click('#start')
  // Release from the displayed angle inside the accelerated frame loop.
  await desktop.waitForFunction(() => !document.querySelector('#spin').hidden)
  await desktop.keyboard.down('ArrowRight')
  await desktop.waitForFunction(() => {
    if (!(Number.parseInt(document.querySelector('#move').textContent) >= 148)) return false
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowRight' }))
    return true
  })
  await desktop.keyboard.up('ArrowRight')
  await desktop.waitForFunction(() => document.querySelector('#move').textContent === '180')
  await steerToFinish(desktop)
  await desktop.waitForSelector('body[data-state=finished]', { timeout: 65000 })
  const points = parseInt((await desktop.textContent('#record-value')).replaceAll(',', ''))
  assert.ok(points > 0)
  await desktop.waitForSelector('#arcade.celebrating[open]')
  assert.equal(await desktop.textContent('#record-value'), points.toLocaleString('en-US') + ' pts')
  await desktop.click('#done')
  assert.equal(await saved('ambre-freestyle-skis'), null)
  assert.equal(submitted.length, 2)
  await desktop.click('#finish-records')
  await desktop.waitForSelector('#board-status button')
  offline = false
  await desktop.click('#board-status button')
  await desktop.waitForFunction(() => document.querySelector('#initials').value === 'X1R')
  await desktop.click('#post-run button')
  await desktop.waitForSelector('#post-run[hidden]', { state: 'attached' })
  assert.equal(submitted.length, 3)
  assert.equal(submitted[2].board, 'ambre-freestyle-skis')
  assert.equal(submitted[2].metric, 'points')
  assert.equal(submitted[2].value, points)
  assert.deepEqual(await saved('ambre-freestyle-skis'), { name: 'X1R', value: points })
  console.log('Offline play, optional save, prefill and recovery passed with', points, 'points')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
