// Exercise the built game without exposing renderer internals in production.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { mockAnalytics } from './mock-analytics.js'

const server = process.env.SITE ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = process.env.SITE || server.resolvedUrls.local[0]
const mac = process.platform === 'darwin'
const useWebKit = process.argv.includes('--webkit')
const requireWebGPU = process.argv.includes('--webgpu')
const browser = useWebKit
  ? await webkit.launch()
  : await chromium.launch({ args: mac ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader'] })
const outputDir = '.check/resolution/' + browser.browserType().name()
const errors = []

async function check(phone) {
  const mode = phone ? 'basic' : 'hdr'
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 720 },
    deviceScaleFactor: phone ? 3 : 2,
    hasTouch: phone,
  })
  page.on('pageerror', (e) => errors.push(e.message))
  await mockAnalytics(page)
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.route('**/api/client.js*', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: 'export const arcade = () => ({name: ""})' }),
  )
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype
    const { drawElements } = gl
    // Sample one indexed mountain draw. Ignore square shadow maps and fullscreen passes.
    gl.drawElements = function (...args) {
      if (!window.mountain && args[1] > 1000) {
        const [, , w, h] = this.getParameter(this.VIEWPORT)
        if (w !== h) window.mountain = [w, h]
      }
      return drawElements.apply(this, args)
    }
    if (!window.GPUTexture) return
    // On WebGPU the mountain fills the non-square color + depth target.
    const sizes = new WeakMap()
    const { createView } = GPUTexture.prototype
    GPUTexture.prototype.createView = function (...args) {
      const view = createView.apply(this, args)
      sizes.set(view, [this.width, this.height])
      return view
    }
    const { beginRenderPass } = GPUCommandEncoder.prototype
    GPUCommandEncoder.prototype.beginRenderPass = function (pass) {
      if (!window.mountain && pass.depthStencilAttachment) {
        const size = sizes.get(pass.colorAttachments[0]?.view)
        if (size && size[0] !== size[1]) window.mountain = size
      }
      return beginRenderPass.call(this, pass)
    }
  })
  const group = page.getByRole('radiogroup', { name: 'Resolution' })
  const choice = (name) => group.getByRole('radio', { name, exact: true })
  async function measure(value) {
    await page.evaluate(() => (window.mountain = null))
    await page.waitForFunction(() => window.mountain)
    const { viewport, output, hud } = await page.evaluate(() => {
      const size = (selector) => {
        const { width, height } = document.querySelector(selector)
        return [width, height]
      }
      return { viewport: window.mountain, output: size('body > canvas'), hud: size('#route-map') }
    })
    const { width, height } = page.viewportSize()
    const ratio = Math.min(1.8, Math.sqrt(2350000 / (width * height)))
    assert.deepEqual(output, [Math.floor(width * ratio), Math.floor(height * ratio)])
    assert.deepEqual(hud, [400, 360])
    assert.deepEqual(viewport, output.map((n) => Math.floor(n * value)))
    console.log(await page.getAttribute('body', 'data-backend'), mode, value, viewport, 'canvas', output)
  }
  async function start() {
    const target = new URL(url)
    if (phone) target.searchParams.set('basic', '')
    await page.goto(target.href)
    await page.click('[data-ride=skis]')
    await page.click('#start')
    await page.waitForSelector('body[data-state=riding]')
    assert.equal(await page.getAttribute('body', 'data-mode'), mode)
    if (phone || requireWebGPU) {
      assert.equal(await page.getAttribute('body', 'data-backend'), phone ? 'webgl2' : 'webgpu')
    }
    assert.ok(await group.isHidden())
  }
  async function settings() {
    if (phone) {
      await page.tap('#pause')
      await page.tap('#open-settings')
    } else {
      await page.keyboard.press('Escape')
      await page.focus('#open-settings')
      await page.keyboard.press('Enter')
    }
    await page.waitForSelector('#settings[open]')
  }
  await start()
  await settings()
  assert.ok(await group.isVisible())
  assert.ok(await choice('Auto').isChecked())
  await measure(1)
  const time = await page.textContent('time')
  const position = await group.boundingBox()
  if (!phone) {
    await page.focus('#close-settings')
    if (await page.isVisible('#camera')) await page.keyboard.press(useWebKit && mac ? 'Alt+Tab' : 'Tab')
    await page.keyboard.press(useWebKit && mac ? 'Alt+Tab' : 'Tab')
    assert.ok(await choice('Auto').evaluate((input) => document.activeElement === input))
    await page.keyboard.press('Space')
  }
  for (const percent of [100, 85, 70, 50]) {
    const radio = choice(percent + '%')
    if (phone) await radio.tap()
    else await page.keyboard.press('ArrowRight')
    assert.ok(await radio.isChecked())
    assert.equal(await page.textContent('time'), time)
    assert.deepEqual(await group.boundingBox(), position)
    await measure(percent / 100)
  }
  await page.screenshot({ path: outputDir + '/' + mode + '.jpg', scale: 'css' })
  if (phone) {
    await page.tap('#close-settings')
    await page.tap('#go')
  } else {
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
  }
  await page.waitForSelector('body[data-state=riding]')
  await page.waitForFunction((t) => document.querySelector('time').textContent !== t, time)
  await measure(0.5)
  if (requireWebGPU && !phone) {
    // The replacement canvas must steer the ongoing run and keep the HUD and held keys.
    const canvas = page.locator('body > canvas')
    const label = await canvas.getAttribute('aria-label')
    await page.keyboard.down('Space')
    await page.waitForFunction(() => document.querySelector('#jump').textContent === 'Tuck')
    await canvas.evaluate((c) => c.getContext('webgpu').getConfiguration().device.destroy())
    await page.waitForSelector('body[data-state=riding][data-backend=webgl2]')
    assert.equal(await canvas.getAttribute('aria-label'), label)
    assert.match(await page.textContent('#jump'), /Tuck|Release/)
    await page.keyboard.up('Space')
    await measure(0.5)
    const speed = Number(await page.textContent('#pace strong'))
    await page.mouse.move(400, 300)
    await page.mouse.down()
    await page.mouse.move(400, 425)
    await page.waitForFunction(
      (before) => Number(document.querySelector('#pace strong').textContent) < before - 10,
      speed,
    )
    await page.mouse.up()
  }
  await start()
  await measure(0.5)
  await settings()
  assert.ok(await choice('50%').isChecked())
  if (phone) {
    await page.setViewportSize({ width: 844, height: 390 })
    await measure(0.5)
    await choice('Auto').tap()
  } else {
    await choice('50%').focus()
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft')
  }
  assert.ok(await choice('Auto').isChecked())
  await measure(1)
  assert.equal(await page.evaluate(() => localStorage.getItem('alpenglow.resolution')), 'auto')
  await page.close()
}

try {
  await mkdir(outputDir, { recursive: true })
  await check(false)
  await check(true)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server?.close()
}
