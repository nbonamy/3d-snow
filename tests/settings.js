// Exercise camera selection and the compact pause menu in the built game.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
import { build, preview } from 'vite'
import { mockAnalytics } from './mock-analytics.js'
import * as camera from '@nbonamy/3d-engine-snow/camera.js'

const useWebKit = process.argv.includes('--webkit')
const out = '.check/settings'
const config = { logLevel: 'warn', build: { outDir: out + '/build' } }
await build(config)
const server = await preview({ build: config.build, preview: { host: '127.0.0.1', port: 0 } })
const browser = useWebKit
  ? await webkit.launch()
  : await chromium.launch({ args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'] })
const dir = out + '/' + browser.browserType().name()
const errors = []
const url = server.resolvedUrls.local[0] + '?track=remarkables'
const riding = 'body[data-state=riding]'
const paused = 'body[data-state=paused]'
const settings = '#settings[open]'
const hasCamera = !!camera.cameraModes
const shot = (p, name) => p.screenshot({ path: dir + '/' + name + '.jpg', quality: 90 })

async function open(phone = false) {
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1024, height: 640 },
    hasTouch: phone,
  })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => errors.push(e.message))
  await mockAnalytics(page)
  await page.route('**/api/client.js*', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: 'export const arcade = () => ({name:""})' }),
  )
  await page.goto(url)
  await page.waitForSelector('#slopes[open]')
  return page
}

async function views() {
  const p = await open()
  const key = p.keyboard
  const group = p.getByRole('radiogroup', { name: 'Camera' })
  const check = async (choice) => assert.equal(await p.inputValue('#camera input:checked'), choice)
  await key.press('c')
  await p.click('#start')
  await p.waitForSelector(riding)
  assert.ok(await group.isHidden())
  await key.press('Escape')
  await p.waitForSelector(paused)
  assert.ok(await group.isHidden())
  await p.setViewportSize({ width: 512, height: 300 })
  for (const selector of ['main .hints.keys', '#objective', '#resolution']) assert.ok(await p.isHidden(selector))
  for (const selector of ['#slope', '#go', '#open-settings']) assert.ok(await p.isVisible(selector))
  await shot(p, 'compact-pause')
  await p.click('#slope')
  await p.waitForSelector('#slopes[open]')
  await p.evaluate(() => new Promise(requestAnimationFrame))
  assert.ok((await p.locator('#close').boundingBox()).y >= 0)
  await p.click('#close')
  await p.focus('#open-settings')
  await key.press('Enter')
  await p.waitForSelector(settings)
  // The five resolution choices used to run together on short displays.
  const widths = await p.locator('#resolution input').evaluateAll((choices) =>
    choices.map((choice) => choice.getBoundingClientRect().width),
  )
  assert.equal(widths.length, 5)
  assert.ok(Math.min(...widths) >= 44)
  await shot(p, 'compact-settings')
  await key.press('r')
  assert.ok(await p.isVisible(paused))
  assert.equal(await group.isVisible(), hasCamera)
  await key.press('Escape')
  await p.waitForSelector(settings, { state: 'hidden' })
  assert.ok(await p.isVisible(paused))
  await p.setViewportSize({ width: 1024, height: 640 })
  if (hasCamera) {
    await check('follow')
    await key.press('c')
    await check('follow')
    await key.press('Escape')
    await p.waitForSelector(riding)
    await p.focus('#audio')
    await key.press('c')
    await check('follow')
    await p.locator('#audio').blur()
    for (const code of ['Shift+c', 'Control+c', 'Alt+c', 'Meta+c', 'f']) await key.press(code)
    await check('follow')
    for (const mode of ['wide', 'first-person', 'follow']) {
      await key.down('c')
      await key.down('c') // auto-repeat
      await key.up('c')
      await check(mode)
      await p.waitForTimeout(140)
      await shot(p, mode)
    }
    await key.press('Escape')
    await p.click('#open-settings')
    await group.getByRole('radio', { name: 'Follow' }).focus()
    await key.press('ArrowRight')
    await key.press('Space')
    await check('wide')
    assert.ok(await p.isVisible(paused))
    await key.press('Escape')
    await p.waitForSelector(settings, { state: 'hidden' })
    await key.press('Escape')
    await p.waitForSelector(riding)
    await key.press('r')
    await check('wide')
    await p.reload()
    await p.waitForSelector('#slopes[open]')
    await check('wide')
    await p.addInitScript(() => {
      for (const method of ['getItem', 'setItem']) {
        const original = Storage.prototype[method]
        Storage.prototype[method] = function (key, ...args) {
          if (key === 'alpenglow.camera') throw new DOMException('Storage blocked', 'SecurityError')
          return original.call(this, key, ...args)
        }
      }
    })
    await p.reload()
    await p.waitForSelector('#slopes[open]')
    await check('follow')
    await p.click('#start')
    await p.waitForSelector(riding)
    await key.press('c')
    await check('wide')
  }
  await p.close()
}

async function phone() {
  const p = await open(true)
  await p.tap('#start')
  await p.waitForSelector(riding)
  await p.tap('#pause')
  await p.waitForSelector(paused)
  await shot(p, 'pause')
  await p.tap('#open-settings')
  assert.equal(await p.isVisible('#camera'), hasCamera)
  if (hasCamera) {
    const time = await p.textContent('time')
    await p.getByRole('radio', { name: 'First person' }).tap()
    assert.equal(await p.inputValue('#camera input:checked'), 'first-person')
    assert.equal(await p.textContent('time'), time)
  }
  await shot(p, 'settings')
  await p.tap('#close-settings')
  await p.tap('#go')
  await p.waitForSelector(riding)
  if (hasCamera) assert.equal(await p.inputValue('#camera input:checked'), 'first-person')
  await p.close()
}

try {
  await mkdir(dir, { recursive: true })
  await views()
  await phone()
  assert.deepEqual(errors, [])
  console.log(browser.browserType().name(), { hasCamera })
} finally {
  await browser.close()
  await server.close()
}
