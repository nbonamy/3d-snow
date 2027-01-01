// Run against a relative-base release bundle or a deployed copy.
// Only normal game controls. No score submissions or local test hooks.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mockAnalytics } from './mock-analytics.js'
import { collectionFor, destinations, tour } from '../src/tour/index.js'

const target = process.env.SITE
const server = target ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = target || server.resolvedUrls.local[0]
const browser = await chromium.launch({
  args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
const page = await browser.newPage({ viewport: { width: 1180, height: 742 } })
const events = await mockAnalytics(page)
page.on('pageerror', (err) => errors.push(err.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('response', (r) => {
  if (!r.ok() && r.status() >= 400) errors.push(r.status() + ' ' + r.url())
})
const chosen = process.argv.slice(2)
try {
  await mkdir('.check', { recursive: true })
  // A shared track opens in the picker, even at the bottom of the scrolling list.
  await page.setViewportSize({ width: 844, height: 390 })
  for (const id of [...Object.keys(destinations), 'unknown', 'constructor']) {
    await page.goto(new URL('?track=' + id, url).href)
    await page.waitForSelector('#slopes[open]')
    await page.evaluate(() => document.fonts.ready)
    const expected = Object.hasOwn(destinations, id) ? id : 'ambre'
    const selected = page.locator('#routes [aria-pressed=true]')
    assert.equal(await selected.getAttribute('data-slope'), expected)
    assert.equal(
      await page.getAttribute('[data-collection][aria-pressed=true]', 'data-collection'),
      collectionFor(expected),
    )
    assert.equal(await page.getAttribute('body', 'data-state'), 'welcome')
    const box = await selected.boundingBox()
    const list = await page.locator('#routes').boundingBox()
    assert.ok(box.y >= list.y && box.y + box.height <= list.y + list.height, id + ' is clipped')
  }
  await page.goto(new URL('?track=cape&source=test#local', url).href)
  await page.click('[data-collection="world"]')
  await page.click('[data-slope="caron"]')
  const shared = new URL('?track=caron', url).href
  assert.equal(await page.locator('#track-link').evaluate((a) => a.href), shared)
  assert.equal(page.url(), new URL('?track=caron&source=test#local', url).href)
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: (text) => (window.copied = text) },
    })
  })
  await page.click('#track-link')
  assert.equal(await page.evaluate(() => window.copied), shared)
  assert.equal(await page.getAttribute('body', 'data-state'), 'welcome')
  assert.equal(await page.textContent('#track-link span'), 'Copied')
  await page.goto(shared)
  assert.equal(await page.getAttribute('[data-slope=caron]', 'aria-pressed'), 'true')
  const ids = await page
    .locator('#routes button:visible')
    .evaluateAll((nodes) => nodes.map((b) => b.dataset.slope))
  assert.deepEqual(ids, Object.keys(tour))
  // Keyboard selection of the last mountain should scroll the route
  // list while the weather controls and the start button stay on screen.
  for (const [width, height] of [
    [601, 375],
    [844, 390],
    [390, 844],
    [1180, 742],
  ]) {
    await page.setViewportSize({ width, height })
    const collections = page.locator('#terrain-art [data-collection]')
    assert.deepEqual(await collections.allInnerTexts(), ['Originals', 'World Tour', 'Snow Park'])
    assert.ok(await collections.evaluateAll((tabs) => tabs.every((tab) => tab.scrollWidth <= tab.clientWidth)))
    await page.locator('#routes button:visible').last().focus()
    await page.keyboard.press('Enter')
    const layout = await page.evaluate(() => {
      const box = (selector) => document.querySelector(selector).getBoundingClientRect()
      const selected = box('#routes [aria-pressed=true]:not([hidden])')
      const tabs = box('#terrain-art [role=group]')
      const list = box('#routes')
      return {
        fits: box('#weather').top >= 0 && box('#start').bottom <= innerHeight,
        visible: selected.top >= list.top - 1 && selected.bottom <= list.bottom + 1,
        gap: tabs.top < list.top ? list.top - tabs.bottom : null,
      }
    })
    assert.ok(layout.gap === null || layout.gap >= 4, 'Scrolled tracks touch the divider at ' + width + '×' + height)
    assert.ok(layout.fits && layout.visible, 'World Tour selection clipped at ' + width + '×' + height)
  }
  const credits = await page.request.get(new URL('terrain.html', url).href)
  assert.ok(credits.ok())
  const map = page.locator('#route-map')
  const piste = page.locator('#piste')
  const altimeter = page.locator('#altimeter')
  for (const id of chosen.length ? chosen : ids) {
    assert.ok((await credits.text()).includes('tour/' + id + '.json'))
    const route = page.locator('button[data-slope=' + id + ']')
    await route.focus()
    await page.keyboard.press('Enter')
    assert.equal(await route.getAttribute('aria-pressed'), 'true')
    const artwork = await page.locator('#terrain-title').evaluate(async (el) => {
      const image = new Image()
      image.src = getComputedStyle(el).backgroundImage.match(/url\("(.*?)"\)/)[1]
      await image.decode()
      return new URL(image.src).pathname
    })
    assert.ok(artwork.endsWith('/setup/' + id + '.webp'), id + ' is showing the wrong mountain')
    await page.click('#start')
    await page.waitForSelector('body[data-state=riding][data-slope=' + id + ']')
    assert.equal(await page.textContent('#slope b'), tour[id].name)
    assert.equal(await page.textContent('#distance'), tour[id].finish.toLocaleString('en-US') + ' m')
    assert.equal(await page.isVisible('#peaks'), !!tour[id].expedition)
    if (tour[id].expedition) {
      await page.keyboard.press('v')
      await page.waitForSelector('#lookout[open] #skyline button:visible')
      const progress = () => page.locator('#progress').getAttribute('style')
      const here = await progress()
      assert.equal(await page.isVisible('#pace'), false)
      const labels = await page.locator('#skyline button:visible strong').allTextContents()
      const expected = id === 'everest' ? 'Lhotse' : 'Aiguille de Charlanon'
      assert.ok(labels.includes(expected), 'Missing ' + expected + ' among ' + labels.join(', '))
      const bearing = await page.textContent('#compass')
      await page.keyboard.press('ArrowRight')
      await page.waitForFunction((b) => document.querySelector('#compass').textContent !== b, bearing)
      assert.equal(await progress(), here, 'Riding continued while looking around')
      await page.keyboard.press('v')
      assert.equal(await page.isVisible('#lookout'), false)
      await page.waitForFunction(() => window.runEvents?.at(-1) === 'resume')
      await page.click('#peaks')
      await page.click('#back-to-snow')
      assert.equal(await page.isVisible('#pace'), true)
      await page.waitForFunction(() => window.runEvents?.at(-1) === 'resume')
      assert.deepEqual((await events()).slice(-4), ['pause', 'resume', 'pause', 'resume'])
    } else {
      await page.keyboard.press('v')
      assert.equal(await page.isVisible('#lookout'), false)
    }
    await page.keyboard.down('ArrowLeft')
    await page.waitForTimeout(330)
    await page.keyboard.up('ArrowLeft')
    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(485)
    await page.keyboard.up('ArrowRight')
    await page.keyboard.down('Space')
    const metres = () =>
      page.evaluate(
        (length) => Number(document.querySelector('#progress').style.transform.slice(7, -1)) * length,
        tour[id].finish,
      )
    await page.waitForTimeout(920)
    const before = await metres()
    const speed = Number(await page.textContent('#pace strong'))
    assert.ok(speed > 5 && before > 3, id + ' did not advance')
    if (tour[id].expedition) {
      assert.match(await altimeter.textContent(), /^\d,\d{3} m · \d{1,2}°$/)
      assert.ok(await altimeter.isVisible())
    } else {
      assert.equal(await altimeter.textContent(), '', 'Summit reading carried over to ' + id)
    }
    const [, panel, colour, name = panel] = tour[id].signs[0]
    assert.equal(await piste.locator('span:last-child').textContent(), name.replace(/^\d+ /, ''))
    assert.equal(await piste.getByRole('img').getAttribute('data-colour'), colour)
    const box = await piste.boundingBox()
    const viewport = page.viewportSize()
    assert.ok(Math.abs(box.x + box.width / 2 - viewport.width / 2) < 1 && box.y > viewport.height * 0.8)
    assert.ok(await map.isVisible(), id + ' missing route map')
    const drawn = await map.evaluate((canvas) => {
      const { width, height } = canvas
      const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data
      let arrow = 0,
        line = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] < 180 || pixels[i] < 240) continue
        if (pixels[i + 1] < 120) arrow++
        if (pixels[i + 1] > 240) line++
      }
      return arrow > 200 && line > 400
    })
    assert.ok(drawn, id + ' route map missing rider or piste')
    await page.keyboard.up('Space')
    await page.screenshot({ path: '.check/' + (target ? 'live-' : 'local-') + id + '.jpg', quality: 90 })
    if (id === 'zermatt' || tour[id].expedition) {
      await page.setViewportSize({ width: 320, height: 568 })
      const label = await piste.boundingBox()
      assert.ok(label.x > 0 && Math.abs(label.x + label.width / 2 - 160) < 1)
      const pace = await page.locator('#pace').boundingBox()
      const clock = await page.locator('time').boundingBox()
      assert.ok(pace.x + pace.width < label.x && label.x + label.width < clock.x)
      assert.ok(await page.locator('#gates').isHidden())
      if (id === 'zermatt') assert.equal(await piste.getByRole('img').textContent(), '85')
      else {
        const reading = await altimeter.boundingBox()
        assert.ok(reading.x >= 0 && reading.x + reading.width < label.x && reading.y + reading.height <= 568)
      }
      await page.setViewportSize(viewport)
    }
    await page.click('#restart')
    assert.ok((await metres()) < before)
    await page.click('#pause')
    assert.ok(await map.isHidden())
    assert.ok(await piste.isHidden())
    await page.click('#slope')
    await page.waitForSelector('#slopes[open]')
    assert.equal(await route.getAttribute('aria-pressed'), 'true')
    if (id === 'caron') {
      await page.click('[data-collection=originals]')
      await page.keyboard.press('Escape')
      await page.waitForURL(shared)
      assert.equal(await page.getAttribute('body', 'data-state'), 'paused')
      await page.click('#slope')
    }
    console.log(
      id,
      await page.getAttribute('body', 'data-mode'),
      Math.round(before) + 'm',
      speed + 'km/h, restart and pause OK',
    )
  }
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
  await server?.close()
}
