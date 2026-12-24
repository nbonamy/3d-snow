import { driverBuild, steerToFinish } from './driving.js'
import { mockAnalytics } from './mock-analytics.js'
import { chromium } from 'playwright'
import { build, preview } from 'vite'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'

// Test one stable bundle even while the linked engine is being edited.
await build(driverBuild)
const server = await preview({ build: driverBuild.build, preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const events = await mockAnalytics(page)
const url = server.resolvedUrls.local[0]
const state = () => page.getAttribute('body', 'data-state')
const capture = async (name) => page.screenshot({ path: '.check/' + name + '.jpg', quality: 94 })
async function checkTrickPosition(p, landed) {
  const boxes = await p.evaluate(() => {
    return ['#move', '#award'].map((selector) => {
      const range = document.createRange()
      range.selectNodeContents(document.querySelector(selector))
      const box = range.getBoundingClientRect()
      return {
        x: box.x + box.width / 2 - innerWidth / 2,
        left: box.left / innerWidth,
        top: box.top / innerHeight,
        bottom: box.bottom / innerHeight,
      }
    })
  })
  for (const box of boxes) {
    if (landed) {
      assert.ok(Math.abs(box.x) <= 1, JSON.stringify(box))
      assert.ok(box.top > 0.1 && box.bottom < 0.4, JSON.stringify(box))
    } else {
      assert.ok(box.left < 0.08 && box.top > 0.65, JSON.stringify(box))
    }
  }
}
const key = page.keyboard
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (['warning', 'error'].includes(m.type())) errors.push(m.text())
})
try {
  await mkdir('.check', { recursive: true })
  // The standalone smoke test doesn't require the local arcade server.
  await page.route('**/api/client.js*', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: 'export const arcade = () => ({ name: "" })' }),
  )
  // Hold one real texture back to observe partial asset progress.
  const { promise: textureReady, resolve: releaseTexture } = Promise.withResolvers()
  await page.route('**/ice.webp', async (route) => {
    await textureReady
    await route.continue()
  })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  assert.match(await page.getAttribute('meta[name="snow-engine"]', 'content'), /^[0-9a-f]{16}$/)
  await page.waitForSelector('#slopes[open]')
  assert.equal(await state(), 'welcome')
  assert.deepEqual(await page.locator('.choices h3').allTextContents(), ['01 Ride', '02 Terrain', '03 Mode'])
  assert.equal(await page.locator('#setup > header #weather button').count(), 4)
  const artwork = (id) => page.locator(id).evaluate((el) => el.style.backgroundImage)
  const terrain = await artwork('#terrain-title')
  const board = await artwork('#ride-title')
  await page.click('[data-ride=skis]')
  const skis = await artwork('#ride-title')
  assert.notEqual(skis, board)
  assert.equal(await artwork('#terrain-title'), terrain)
  await page.click('[data-run=race]')
  assert.match(await artwork('#mode-title'), /skis-race/)
  assert.equal(await artwork('#ride-title'), skis)
  await page.click('[data-weather=fog]')
  await page.click('#night')
  for (const selector of ['[data-ride=skis]', '[data-slope=ambre]', '[data-run=race]', '[data-weather=fog]', '#night']) {
    assert.equal(await page.getAttribute('#setup ' + selector, 'aria-pressed'), 'true')
  }
  await page.click('#night')
  await page.click('[data-weather=sunny]')
  await page.click('[data-run=freeride]')
  await page.click('[data-ride=board]')
  await capture('welcome')
  await page.click('#start')
  const loading = page.getByRole('progressbar', { name: /Col d’Ambre/i })
  await loading.waitFor({ timeout: 5000 })
  await page.waitForFunction(() => document.querySelector('#loading progress').value > 0)
  assert.ok(await loading.evaluate((bar) => bar.value < bar.max))
  assert.equal(await state(), 'loading')
  assert.deepEqual(await events(), ['alpenglow'])
  await capture('loading')
  releaseTexture()
  await page.waitForSelector('body[data-mode]')
  assert.equal(await state(), 'riding')
  assert.ok(await page.locator('#piste').isHidden())
  assert.equal(await page.locator('#loading progress').evaluate((bar) => bar.position), 1)
  assert.equal(await page.locator('#loading').isVisible(), false)
  console.log('Renderer', await page.getAttribute('body', 'data-mode'))
  await capture('ready')
  assert.equal(await page.getAttribute('body', 'data-run'), 'freeride')
  // Play the park and slalom in separate browser contexts alongside the real-time freeride.
  const otherModes = Promise.all(
    ['race', 'freestyle'].map(async (mode) => {
      const p = await browser.newPage({ viewport: { width: 960, height: 540 } })
      const attempts = await mockAnalytics(p)
      p.on('pageerror', (e) => errors.push(e.message))
      await p.goto(url)
      await p.click('button[data-run=' + mode + ']')
      await p.click('#start')
      await p.waitForSelector('body[data-state=riding][data-run=' + mode + ']')
      if (mode === 'freestyle') {
        await p.waitForFunction(
          () => Number(document.querySelector('#progress').style.transform.slice(7, -1)) >= 0.031,
        )
        await p.keyboard.down('ShiftLeft')
        await p.keyboard.down('Space')
        await p.waitForFunction(
          () => Number(document.querySelector('#progress').style.transform.slice(7, -1)) >= 0.051,
        )
        await p.keyboard.up('Space')
        await p.waitForFunction(() => !document.querySelector('#spin').hidden)
        await p.keyboard.down('ArrowLeft')
        await p.keyboard.down('ArrowDown')
        // Shift from the run-in must not add an unsolicited grab.
        await p.waitForTimeout(180)
        assert.doesNotMatch(await p.textContent('#move'), /Grab/)
        await p.keyboard.up('ShiftLeft')
        await p.keyboard.down('ShiftRight')
        await p.waitForFunction(() => document.querySelector('#move').textContent.includes('Grab'))
        assert.equal(await p.textContent('time'), '0 pts')
        await p.screenshot({ path: '.check/grab.jpg' })
        await p.keyboard.up('ShiftRight')
        await p.waitForFunction(() => Number.parseInt(document.querySelector('#move').textContent) >= 337)
        await p.keyboard.up('ArrowLeft')
        await p.waitForFunction(
          () => Number(document.querySelector('#move').textContent.match(/Backflip (\d+)/)?.[1]) >= 338,
        )
        await p.keyboard.up('ArrowDown')
        await p.waitForFunction(() => document.querySelector('#award').textContent.includes('×1'))
        await checkTrickPosition(p, false)
        for (const id of ['#spin', '#grab', '#jump']) assert.ok(await p.isHidden(id))
        await p.screenshot({ path: '.check/pending-trick.jpg' })
        await p.waitForFunction(
          () =>
            document.querySelector('#move').textContent.includes('360 + Backflip + Grab') &&
            document.querySelector('time').textContent !== '0 pts',
          null,
          { timeout: 4000 },
        )
        assert.match(await p.textContent('#award'), /\+/)
        assert.equal(await p.textContent('#stance'), '')
        await checkTrickPosition(p, true)
        await p.screenshot({ path: '.check/trick.jpg' })
        // Ride over the next kicker without popping. Let go just after
        // contact and verify that the board stays down.
        await p.keyboard.down('Space')
        await p.waitForFunction(() => document.querySelector('#jump').textContent === 'Tuck')
        await p.waitForFunction(() => document.querySelector('#move').textContent.startsWith('Air'))
        await p.waitForTimeout(300)
        await p.screenshot({ path: '.check/absorb.jpg' })
        await p.waitForFunction(() => !document.querySelector('#move').textContent.startsWith('Air'))
        await p.waitForTimeout(110)
        assert.equal(await p.textContent('#jump'), 'Tuck')
        await p.keyboard.up('Space')
        await p.waitForTimeout(250)
        assert.equal(await p.textContent('#jump'), 'Jump')
        assert.equal(await p.isDisabled('#jump'), false)
      }
      await steerToFinish(p)
      await p.waitForSelector('body[data-state=finished]', { timeout: 100000 })
      assert.deepEqual(await attempts(), ['alpenglow', { mode, multiplayer: false }, 'finish'])
      console.log(mode, await p.textContent('h1'), await p.textContent('#result'))
      if (mode === 'freestyle') {
        assert.match(await p.textContent('#result'), /360 \+ Backflip/)
        await p.screenshot({ path: '.check/park-finish.jpg' })
      }
      assert.ok(await p.isVisible('#arcade.celebrating'))
      assert.ok(await p.isDisabled('#post-run button'))
      await p.close()
    }),
  )
  otherModes.catch((e) => errors.push(e.message))

  await key.press('r')
  await key.press('ShiftLeft')
  await page.waitForFunction(() => document.querySelector('#stance').textContent === 'Switch')
  await page.waitForTimeout(210)
  await capture('pivot')
  await page.waitForTimeout(320)
  await capture('flat-switch')
  assert.equal(await page.textContent('#stance'), 'Switch')
  await key.press('ShiftRight')
  await page.waitForFunction(() => document.querySelector('#stance').textContent === '')
  await key.down('ArrowLeft')
  await key.press('ShiftLeft')
  await key.up('ArrowLeft')
  await page.waitForTimeout(100)
  assert.equal(await page.textContent('#stance'), '')
  await key.press('r')
  await key.down('ShiftRight')
  await key.down('ArrowRight')
  await page.waitForTimeout(550)
  const driftSpeed = Number(await page.textContent('strong'))
  await capture('drift')
  await key.up('ArrowRight')
  await key.up('ShiftRight')
  await page.waitForTimeout(100)
  assert.equal(await page.textContent('#stance'), '')
  await key.press('r')
  await key.down('ArrowRight')
  await page.waitForTimeout(550)
  assert.ok(Number(await page.textContent('strong')) > driftSpeed + 3)
  await page.waitForTimeout(180)
  await capture('right')
  await key.up('ArrowRight')
  await key.down('Space')
  await key.press('ShiftRight')
  await page.waitForTimeout(540)
  assert.equal(await page.textContent('#jump'), 'Tuck')
  assert.equal(await page.textContent('#stance'), '')
  await capture('tuck')
  await key.up('Space')
  await page.waitForTimeout(200)
  assert.equal(await page.textContent('#jump'), 'Jump')
  assert.equal(await page.isDisabled('#jump'), false)
  await key.press('r')
  await key.down('Space')
  await page.waitForFunction(
    () => Number(document.querySelector('#progress').style.transform.slice(7, -1)) >= 0.06,
  )
  await capture('trail')
  // Pop off the first roller so there's time to finish a full rotation
  // after clearing the minimum height. A low direction tap must not flip.
  await page.waitForFunction(
    () => Number(document.querySelector('#progress').style.transform.slice(7, -1)) >= 0.102,
  )
  assert.equal(await page.textContent('#jump'), 'Release')
  await key.down('ArrowLeft')
  await key.up('Space')
  await page.waitForFunction(
    () => {
      if (document.querySelector('#jump').textContent !== 'Tuck') return false
      for (const type of ['keydown', 'keyup'])
        window.dispatchEvent(new KeyboardEvent(type, { code: 'ArrowDown' }))
      return true
    },
    null,
    { timeout: 1500 },
  )
  await page.waitForFunction(() => Number.parseInt(document.querySelector('#move').textContent) >= 35)
  await capture('lip')
  assert.doesNotMatch(await page.textContent('#move'), /flip/)
  await page.waitForFunction(() => Number.parseInt(document.querySelector('#move').textContent) >= 337)
  await key.up('ArrowLeft')
  await capture('jump')
  await key.press('Escape')
  assert.equal(await state(), 'paused')
  const paused = await page.textContent('time')
  await page.click('#slope')
  await page.click('button[data-weather=snow]')
  await page.click('#night')
  await key.press('Escape')
  await page.waitForSelector('#slopes[open]', { state: 'hidden' })
  assert.equal(await state(), 'paused')
  assert.equal(await page.getAttribute('body', 'data-weather'), 'sunny')
  assert.equal(await page.getAttribute('body', 'data-night'), 'false')
  await page.waitForTimeout(150)
  assert.equal(await page.textContent('time'), paused)
  await page.click('#go')
  await page.waitForFunction(
    () => /^360(?: ×\d+)?$/.test(document.querySelector('#move').textContent),
    null,
    {
      timeout: 2300,
    },
  )
  await capture('spin-landing')
  await key.press('h')
  assert.equal(await page.isVisible('aside'), false)
  await key.press('h')
  assert.equal(await page.isVisible('aside'), true)
  await key.press('m')
  assert.equal(await page.getAttribute('#audio', 'aria-label'), 'Unmute')
  await key.press('m')
  await page.evaluate(() => {
    let count = 0,
      start = performance.now()
    function tick() {
      window.fps = (++count * 1000) / (performance.now() - start)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await steerToFinish(page)
  for (const [pct, name] of [
    [17, 'gully'],
    [25, 'left'],
    [37, 'forest'],
    [58, 'ice'],
    [78, 'pines'],
    [94, 'last'],
    [98, 'line'],
  ]) {
    await page.waitForFunction(
      (p) => Number(document.querySelector('#progress').style.transform.slice(7, -1)) >= p / 100,
      pct,
      { timeout: 90000 },
    )
    await capture(name)
    console.log(
      name,
      await page.textContent('time'),
      await page.textContent('strong'),
      Math.round(await page.evaluate(() => window.fps)),
      'fps',
    )
  }
  await page.waitForSelector('body[data-state=finished]', { timeout: 30000 })
  const score = await page.textContent('h1')
  await page.waitForTimeout(3300)
  assert.equal(await page.textContent('h1'), score)
  await page.waitForSelector('#arcade.celebrating[open]')
  await page.click('#done')
  assert.deepEqual(await events(), [
    'alpenglow',
    ...Array(5).fill({ mode: 'freeride', multiplayer: false }),
    'pause', 'resume', 'finish',
  ])
  await capture('finish')
  console.log(await page.textContent('#result'))
  assert.equal(await page.evaluate(() => localStorage.getItem('alpenglow.best.ambre-freeride-board')), null)
  await page.click('#slope')
  const boardBest = await page.textContent('#record')
  assert.equal(boardBest, '–:––.––')
  for (const ride of ['skis', 'sled']) {
    await page.click('button[data-ride=' + ride + ']')
    assert.equal(await page.textContent('#record'), '–:––.––')
  }
  await page.click('#close')
  await page.click('#go')
  assert.equal(await state(), 'riding')
  await key.press('r')
  assert.match(await page.textContent('time'), /^0:00/)
  await page.close()
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  phone.on('pageerror', (e) => errors.push(e.message))
  await mockAnalytics(phone)
  await phone.goto(url)
  await phone.waitForSelector('#slopes[open]')
  await phone.screenshot({ path: '.check/phone.jpg' })
  await phone.tap('button[data-run=freestyle]')
  await phone.tap('#start')
  await phone.waitForSelector('body[data-state=riding][data-run=freestyle]')
  assert.ok(await phone.isHidden('#audio'))
  assert.ok(await phone.isHidden('#gates'))
  const touch = await phone.context().newCDPSession(phone)
  const { x, y } = await phone.locator('#jump').boundingBox()
  await phone.waitForFunction(
    () => Number(document.querySelector('#progress').style.transform.slice(7, -1)) >= 0.031,
  )
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: x + 30, y: y + 30 }],
  })
  await phone.waitForFunction(
    () => Number(document.querySelector('#progress').style.transform.slice(7, -1)) >= 0.051,
  )
  assert.equal(await phone.textContent('#jump'), 'Release')
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await phone.waitForFunction(() => !document.querySelector('#spin').hidden)
  const controls = await phone.locator('#jump, #grab, #spin').evaluateAll((buttons) =>
    buttons.map((button) => {
      const style = getComputedStyle(button)
      return (
        button.offsetWidth >= 44 && button.offsetHeight >= 44 && style.backgroundColor === 'rgba(0, 0, 0, 0)'
      )
    }),
  )
  assert.deepEqual(controls, [true, true, true])
  assert.ok(await phone.isHidden('#perfect'))
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 100, y: 550 }] })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 105, y: 460 }] })
  await phone.waitForFunction(
    () => Number(document.querySelector('#move').textContent.match(/Frontflip (\d+)/)?.[1]) >= 344,
  )
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await phone.waitForFunction(
    () => document.querySelector('#move').textContent === 'Frontflip',
    {},
    { timeout: 1900 },
  )
  assert.notEqual(await phone.textContent('time'), '0 pts')
  assert.ok(await phone.isVisible('#perfect'))
  assert.equal(await phone.textContent('#perfect'), 'Perfect ×1.5')
  assert.equal(await phone.textContent('#award'), '+' + (await phone.textContent('time')))
  await checkTrickPosition(phone, true)
  assert.ok(await phone.isHidden('#grab'))
  assert.ok(await phone.isHidden('#spin'))
  await phone.screenshot({ path: '.check/mobile-ride.jpg' })
  assert.equal(await phone.getAttribute('body', 'data-state'), 'riding')
  const earned = await phone.textContent('time')
  await phone.tap('#jump')
  await phone.waitForFunction(() => document.querySelector('#jump').textContent === 'Tuck')
  await phone.waitForFunction(() => document.querySelector('#jump').textContent === 'Jump')
  assert.equal(await phone.textContent('#award'), '')
  assert.ok(await phone.isHidden('#perfect'))
  assert.equal(await phone.textContent('time'), earned)
  await phone.keyboard.press('r')
  await phone.tap('#jump')
  await phone.waitForFunction(() => document.querySelector('#jump').textContent === 'Tuck')
  assert.equal(await phone.isDisabled('#jump'), false)
  await phone.waitForFunction(() => document.querySelector('#jump').textContent === 'Jump')
  assert.equal(await phone.textContent('time'), '0 pts')
  // Press while tricks are still available on the way down.
  // Tuck immediately and stay tucked through contact without a spin or rebound.
  await phone.waitForFunction(() => document.querySelector('#move').textContent === 'Air · 0.9s')
  assert.ok(await phone.isVisible('#spin'))
  await phone.keyboard.down('Space')
  await phone.waitForFunction(() => document.querySelector('#jump').textContent === 'Tuck', null, {
    timeout: 150,
  })
  assert.match(await phone.textContent('#move'), /^Air ·/)
  await phone.waitForTimeout(700)
  assert.equal(await phone.textContent('#jump'), 'Tuck')
  await phone.keyboard.up('Space')
  await phone.waitForTimeout(150)
  assert.equal(await phone.textContent('#jump'), 'Jump')
  assert.doesNotMatch(await phone.textContent('#move'), /360|landing/)
  assert.equal(await phone.textContent('time'), '0 pts')
  await otherModes
  // Keep the grab through touchdown. Only the result and its snow move
  // to the centre, and restarting mid-effect must leave a clean HUD.
  await phone.tap('#restart')
  await phone.waitForSelector('#grab:enabled')
  const grab = await phone.locator('#grab').boundingBox()
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: grab.x + grab.width / 2, y: grab.y + grab.height / 2 }],
  })
  await phone.waitForFunction(() => document.querySelector('#award').textContent.includes('×1'))
  await checkTrickPosition(phone, false)
  await phone.waitForSelector('#callout.lost')
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  assert.equal(await phone.textContent('#move'), 'Rough landing')
  assert.match(await phone.textContent('#award'), /^[1-9][\d,]* pts$/)
  assert.equal(await phone.textContent('time'), '0 pts')
  await checkTrickPosition(phone, true)
  await phone.waitForFunction(() => {
    const c = document.querySelector('#score-snow')
    return (
      !c.hidden &&
      c
        .getContext('2d')
        .getImageData(0, 0, c.width, c.height)
        .data.some((v) => v > 0)
    )
  })
  await phone.waitForTimeout(170)
  await phone.screenshot({ path: '.check/rough-landing.jpg' })
  // The title fades with the final digit. The remaining snow drifts away on its own.
  await phone.waitForFunction(() => getComputedStyle(document.querySelector('#move')).opacity === '0', null, {
    timeout: 1800,
  })
  assert.ok(await phone.isVisible('#score-snow'))
  assert.equal(await phone.locator('#callout').evaluate((el) => el.style.opacity), '1')
  await phone.tap('#restart')
  assert.ok(await phone.isHidden('#score-snow'))
  assert.equal(await phone.textContent('#award'), '')
  assert.ok(await phone.isHidden('#spin'))
  await phone.waitForFunction(() => !document.querySelector('#spin').hidden)
  const spin = await phone.locator('#spin').boundingBox()
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: spin.x + 32, y: spin.y + 32 }],
  })
  await phone.waitForFunction(
    () => Number(document.querySelector('#move').textContent.match(/(\d+)°/)?.[1]) >= 162,
  )
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await phone.waitForFunction(() => document.querySelector('#stance').textContent === 'Switch')
  assert.equal(await phone.textContent('#move'), '180')
  assert.ok(await phone.isHidden('#callout.combo'))
  assert.equal(await phone.textContent('#gates'), 'Combo 1 · Next ×1.25')
  assert.ok(await phone.isVisible('#run-stat'))
  assert.ok(await phone.isHidden('#run-caption'))
  await phone.screenshot({ path: '.check/switch.jpg' })
  const bankBefore = parseInt((await phone.textContent('time')).replaceAll(',', ''))
  // A quick hop on the runout must carry the multiplier into the next trick.
  await phone.tap('#jump')
  await phone.waitForFunction(() => document.querySelector('#jump').textContent === 'Tuck')
  await phone.waitForFunction(() => document.querySelector('#jump').textContent === 'Jump')
  assert.equal(await phone.textContent('#run-stat'), 'Next ×1.25')
  assert.ok(await phone.isHidden('#callout.lost'))
  await phone.waitForFunction(() => !document.querySelector('#spin').hidden)
  await phone.keyboard.down('x')
  await phone.keyboard.down('g')
  await phone.waitForFunction(
    () => Number(document.querySelector('#move').textContent.match(/(\d+)°/)?.[1]) >= 162,
  )
  await phone.keyboard.up('x')
  await phone.keyboard.up('g')
  await phone.waitForFunction(() => document.querySelector('#move').textContent === 'Switch 180 + Grab')
  assert.equal(await phone.textContent('#stance'), '')
  assert.equal(await phone.textContent('#gates'), 'Combo 2 · Next ×1.5')
  const readAward = async () => parseInt((await phone.textContent('#award')).replaceAll(',', ''))
  const firstScore = await readAward()
  const total = await phone.textContent('time')
  assert.ok(firstScore > 0)
  await phone.waitForSelector('#callout.combo', { timeout: 1600 })
  assert.ok(await phone.isHidden('#perfect'))
  assert.equal(await phone.textContent('#move'), 'Switch 180 + Grab')
  assert.equal(await phone.textContent('#combo'), 'Combo ×1.25')
  const finalScore = await readAward()
  assert.ok(Math.abs(finalScore - firstScore * 1.25) < 1)
  assert.equal(bankBefore + finalScore, parseInt(total.replaceAll(',', '')))
  assert.equal(await phone.textContent('time'), total)
  await phone.waitForTimeout(320)
  await phone.screenshot({ path: '.check/combo.jpg' })
  await checkTrickPosition(phone, true)
  await phone.keyboard.press('Escape')
  assert.ok(await phone.isVisible('#audio'))
  // Switch courses while paused and keep the selected mode through
  // loading, takeoff and restart. The current route opens preselected.
  for (const [id, label, distance, weather, night, ride] of [
    ['cape', 'Black Cape', '2,400 m', 'sunny', true, 'sled'],
    ['birch', 'Silver Birch', '1,740 m', 'snow', true, 'skis'],
    ['gorge', 'Echo Gorge', '1,920 m', 'fog', false, 'board'],
    ['bell', 'Bellfall', '1,780 m', 'snow', false, 'sled'],
  ]) {
    await phone.tap('#slope')
    assert.equal(await phone.locator('#routes [aria-pressed=true]').count(), 1)
    await phone.getByRole('button', { name: new RegExp(label) }).tap()
    await phone.tap('button[data-ride=' + ride + ']')
    assert.equal(await phone.locator('#rides [aria-pressed=true]').count(), 1)
    await phone.tap('button[data-weather=' + weather + ']')
    if ((await phone.getAttribute('#night', 'aria-pressed')) !== String(night)) await phone.tap('#night')
    await phone.tap('#start')
    await phone.waitForSelector('body[data-state=riding][data-slope=' + id + ']')
    assert.equal(await phone.getAttribute('body', 'data-ride'), ride)
    assert.equal(await phone.textContent('#jump'), ride === 'sled' ? 'Gas' : 'Jump')
    assert.equal(await phone.getAttribute('body', 'data-weather'), weather)
    assert.equal(await phone.getAttribute('body', 'data-night'), String(night))
    assert.equal(await phone.textContent('#distance'), distance)
    assert.equal(await phone.getAttribute('body', 'data-run'), 'freestyle')
    await phone.waitForFunction(
      () => Number(document.querySelector('#progress').style.transform.slice(7, -1)) > 0.015,
    )
    await phone.screenshot({ path: '.check/' + id + '-ride.jpg' })
    await phone.tap('#restart')
    assert.equal(await phone.getAttribute('body', 'data-slope'), id)
    assert.equal(await phone.getAttribute('body', 'data-ride'), ride)
    await phone.tap('#pause')
    console.log(id, distance, await phone.getAttribute('body', 'data-mode'))
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
