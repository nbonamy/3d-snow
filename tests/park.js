// Run on a relative-base build with node tests/park.js. Use the actual
// controls in real time, with an offline records client and no score writes.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mockAnalytics } from './mock-analytics.js'

const server = process.env.SITE ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = process.env.SITE || server.resolvedUrls.local[0]
const browser = await chromium.launch({
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
const shot = (p, name) => p.screenshot({ path: '.check/park/' + name + '.jpg', quality: 92 })
const onSnow = 'body[data-state=riding][data-run=freestyle]'
async function open(track, phone = false) {
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 760 },
    hasTouch: phone,
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await mockAnalytics(page)
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await page.route('**/api/client.js*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: 'export const arcade = () => ({name: ""})',
    }),
  )
  await page.goto(new URL('?track=' + track, url).href)
  await page.waitForSelector('#slopes[open]')
  await page.evaluate(() => document.fonts.ready)
  return page
}
async function checkPark(p, id) {
  assert.equal(await p.getAttribute('#track-link', 'href'), '?track=' + id)
  assert.ok(await p.isVisible('[data-collection=park][aria-pressed=true]'))
  assert.ok(await p.isVisible('[data-slope=' + id + '][aria-pressed=true]'))
  assert.ok(await p.isVisible('[data-run=freestyle][aria-pressed=true]'))
  assert.equal(await p.locator('#routes button:visible').count(), 2)
  for (const selector of ['[data-ride=sled]', '[data-run=race]', '[data-run=freeride]']) {
    assert.ok(await p.isHidden(selector))
    assert.ok(await p.isDisabled(selector))
  }
}

try {
  await mkdir('.check/park', { recursive: true })
  const p = await open('park')
  await checkPark(p, 'park')
  await shot(p, 'desktop')
  await p.click('[data-collection=world]')
  await p.click('[data-ride=sled]')
  await p.click('[data-run=race]')
  await p.click('[data-collection=park]')
  await checkPark(p, 'park')
  assert.ok(await p.isVisible('[data-ride=board][aria-pressed=true]'))
  await p.click('[data-collection=originals]')
  for (const item of ['[data-ride=sled]', '[data-run=race]'])
    assert.ok(await p.isVisible(item + '[aria-pressed=true]'))
  await p.click('[data-collection=park]')
  // An explicit choice of ride takes priority over the automatic board fallback.
  await p.click('[data-ride=skis]')
  await p.click('[data-collection=world]')
  assert.ok(await p.isVisible('#rides [data-ride=skis][aria-pressed=true]'))
  await p.click('[data-ride=board]')
  await p.click('[data-collection=park]')
  await p.click('#start')
  await p.waitForSelector(onSnow)
  // Carry Shift onto the first box and release it back on the snow.
  await p.keyboard.down('ShiftRight')
  await p.waitForSelector('.grinding')
  await p.waitForFunction(() => document.querySelector('#move').textContent.startsWith('Boardslide'), null, {
    timeout: 1000,
  })
  assert.equal(await p.textContent('time'), '0 pts')
  await shot(p, 'slide')
  await p.waitForSelector('.banked')
  await p.keyboard.up('ShiftRight')
  await p.waitForTimeout(100)
  assert.equal(await p.textContent('#stance'), '')
  assert.match(await p.textContent('#move'), /Boardslide/)
  const score = await p.textContent('time')
  assert.notEqual(score, '0 pts')
  console.log('Opening boardslide', score)
  await p.keyboard.press('Escape')
  await p.click('#slope')
  await p.click('[data-slope=bigair]')
  await checkPark(p, 'bigair')
  await p.click('[data-ride=skis]')
  await p.click('#start')
  await p.waitForSelector(onSnow + '[data-ride=skis][data-slope=bigair]')
  await p.keyboard.down('Space')
  await p.waitForFunction(() => document.querySelector('#jump').textContent === 'Release')
  await p.keyboard.up('Space')
  await p.waitForFunction(() => !document.querySelector('#spin').hidden)
  await p.keyboard.down('x')
  await p.waitForFunction(() => parseInt(document.querySelector('#move').textContent) >= 300)
  await shot(p, 'flight')
  await p.waitForFunction(() => parseInt(document.querySelector('#move').textContent) >= 703)
  await p.keyboard.up('x')
  // Start tucking after the trick window closes, before the skis touch down.
  await p.waitForFunction(() => document.querySelector('#spin').hidden)
  assert.equal(await p.textContent('#jump'), 'Tuck')
  await p.keyboard.down('ArrowUp')
  await p.waitForSelector('.banked')
  assert.equal(await p.textContent('#move'), '720')
  assert.equal(await p.textContent('#jump'), 'Tuck')
  await p.keyboard.up('ArrowUp')
  await p.waitForTimeout(150)
  assert.equal(await p.textContent('#jump'), 'Jump')
  await shot(p, 'landing')
  await p.waitForSelector('#arcade.celebrating[open]')
  assert.match(await p.textContent('#event'), /Big Air.*Freestyle.*Skis/)
  await p.click('#done')
  assert.match(await p.textContent('#result'), /Top trick · 720/)
  console.log('Big Air on skis', await p.textContent('h1'), await p.textContent('#result'))
  await p.click('#go')
  await p.waitForSelector(onSnow)
  assert.equal(await p.textContent('time'), '0 pts')
  // Reverse a completed flip while adding a spin and grab. The full
  // breakdown and the one banked total must still fit a narrow screen.
  await p.setViewportSize({ width: 375, height: 760 })
  await p.keyboard.down('Space')
  await p.waitForFunction(() => document.querySelector('#jump').textContent === 'Release')
  await p.keyboard.up('Space')
  await p.waitForFunction(() => !document.querySelector('#spin').hidden)
  await p.keyboard.down('ArrowDown')
  await p.keyboard.down('x')
  await p.keyboard.down('g')
  await p.waitForFunction(() => parseInt(document.querySelector('#move').textContent) >= 342)
  await p.keyboard.up('x')
  await p.waitForFunction(
    () => Number(document.querySelector('#move').textContent.match(/Backflip (\d+)/)?.[1]) >= 344,
  )
  await p.keyboard.up('ArrowDown')
  await p.keyboard.down('ArrowUp')
  await p.waitForFunction(
    () => Number(document.querySelector('#move').textContent.match(/Frontflip (\d+)/)?.[1]) >= 344,
  )
  await p.keyboard.up('ArrowUp')
  await p.keyboard.up('g')
  await shot(p, 'multiple-in-flight')
  await p.waitForSelector('.banked')
  assert.equal(await p.textContent('#move'), '360 + Backflip + Frontflip + Mute grab')
  assert.equal(await p.textContent('#award'), '+' + (await p.textContent('time')))
  await p.waitForTimeout(360)
  await shot(p, 'multiple-landed')
  const box = await p.locator('#callout').boundingBox()
  assert.ok(box.y > 0 && box.y + box.height < 760 * 0.4)
  assert.ok(await p.locator('#move').evaluate((move) => move.scrollWidth <= move.clientWidth))
  console.log('Combined landing', await p.textContent('#move'), await p.textContent('#award'))
  await p.close()

  const phone = await open('bigair', true)
  await checkPark(phone, 'bigair')
  await phone.tap('[data-slope=park]')
  await phone.tap('[data-ride=skis]')
  await phone.tap('#night')
  await phone.tap('[data-weather=snow]')
  await phone.waitForTimeout(300)
  await shot(phone, 'phone')
  await phone.tap('#start')
  await phone.waitForSelector(onSnow + '[data-slope=park][data-ride=skis][data-night=true]')
  const touch = await phone.context().newCDPSession(phone)
  await phone.waitForSelector('#grab:enabled')
  const { x, y, width, height } = await phone.locator('#grab').boundingBox()
  assert.equal(await phone.textContent('#grab'), 'Slide')
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: x + width / 2, y: y + height / 2 }],
  })
  await phone.waitForFunction(() => document.querySelector('#move').textContent.startsWith('Ski slide'))
  await shot(phone, 'night-slide')
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await phone.tap('#jump')
  await phone.waitForSelector('.banked')
  assert.match(await phone.textContent('#move'), /Ski slide/)
  assert.notEqual(await phone.textContent('time'), '0 pts')
  console.log('Night slide by touch', await phone.textContent('time'))
  await phone.tap('#restart')
  assert.equal(await phone.textContent('time'), '0 pts')
  await phone.close()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server?.close()
}
