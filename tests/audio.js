// Check Alpenglow's mute and pause controls against the sound reaching the speakers.
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { mockAnalytics } from './mock-analytics.js'

const server = process.env.SITE ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = new URL('?track=ambre', process.env.SITE || server.resolvedUrls.local[0])
const browser = process.argv.includes('--webkit')
  ? await webkit.launch()
  : await chromium.launch({ args: [process.platform === 'darwin' ? '--use-angle=metal' : '--enable-unsafe-swiftshader'] })

async function check(ride) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 720 }, serviceWorkers: 'block' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/*', (route) => {
    const req = route.request()
    if (req.method() !== 'GET') errors.push(req.method() + ' ' + req.url())
    return req.method() === 'GET' ? route.continue() : route.abort()
  })
  await mockAnalytics(page)
  await page.route('**/api/client.js*', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: 'export const arcade = () => ({ name: "" })' }),
  )

  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect
    const data = new Float32Array(2048)
    let output
    AudioNode.prototype.connect = function (dest, ...args) {
      if (dest === this.context.destination) {
        output ??= this.context.createAnalyser()
        connect.call(this, output)
      }
      return connect.call(this, dest, ...args)
    }
    window.volume = () => {
      if (!output) return 0
      output.getFloatTimeDomainData(data)
      return Math.sqrt(data.reduce((sum, n) => sum + n * n, 0) / data.length)
    }
  })
  await page.goto(url.href)
  await page.click('#rides [data-ride=' + ride + ']')
  await page.click('[data-run=freeride]')
  await page.click('#start')
  await page.waitForSelector('body[data-state=riding]')
  const audible = () => page.waitForFunction(() => window.volume() > 0.001)
  const silent = () => page.waitForFunction(() => window.volume() < 0.00001)
  const control = page.locator('#audio')
  await audible()
  assert.equal(await control.getAttribute('aria-label'), 'Mute')
  await page.keyboard.press('m')
  await silent()
  assert.equal(await control.getAttribute('aria-label'), 'Unmute')
  await control.click()
  await audible()
  assert.equal(await control.getAttribute('aria-label'), 'Mute')
  await page.keyboard.press('Escape')
  await page.waitForSelector('body[data-state=paused]')
  await silent()
  await page.keyboard.press('Escape')
  await page.waitForSelector('body[data-state=riding]')
  await audible()
  assert.deepEqual(errors, [])
  console.log(browser.browserType().name(), ride, 'mute key, sound button and pause/resume passed')
  await page.close()
}

try {
  await check('skis')
  await check('board')
} finally {
  await browser.close()
  await server?.close()
}
