// Drive the same mixer as a real run, including the browser's MP3 decoder.
// Offline rendering lets us compare exactly the same motion at different surfaces.
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  cacheDir: '.check/audio-cache',
  server: { host: '127.0.0.1', port: 0 },
})
await server.listen()
const browser = await (process.argv.includes('--webkit') ? webkit : chromium).launch()
try {
  const page = await browser.newPage()
  const url = server.resolvedUrls.local[0] + 'audio-check'
  await page.route(url, (route) => route.fulfill({ contentType: 'text/html', body: '<title>Snow</title>' }))
  await page.goto(url)
  const check = (settings) =>
    page.evaluate(async ({ ride = 'skis', surface, speed = 20, tuck = 0, rate = 48000 }) => {
      const { sound } = await import('/src/audio.js')
      let t = 0,
        ctx,
        samples = 0,
        shots = 0
      window.AudioContext = class extends OfflineAudioContext {
        constructor() {
          super(2, 4 * rate, rate)
          ctx = this
        }
        get currentTime() {
          return t
        }
        resume() {}
        createBufferSource() {
          const node = super.createBufferSource()
          const start = node.start.bind(node)
          node.start = (...args) => {
            if (!node.loop) shots++
            return start(...args)
          }
          return node
        }
      }
      const audio = sound()
      await audio.wake(ride)
      await audio.wake(ride)
      const course = { rails: [{ kind: 'rail' }] }
      const piste =
        surface === 'powder'
          ? null
          : {
              contains(x, s, route) {
                if (x !== 2 || s !== -t * speed || route !== course) throw Error('Wrong piste coordinates')
                samples++
                return true
              },
            }
      const r = { ride, course, x: 2, speed, tuck, boost: 0, impact: 0, slide: 0, leg: 0 }
      const counts = []
      for (let i = 0; i < 180; i++) {
        t = i / 60
        r.time = t
        r.s = -t * speed
        r.ice = surface === 'ice'
        r.rail = surface === 'rail' ? 1 : 0
        const takeoff = surface === 'bump' ? 116 : 84
        r.air = surface === 'air' ? t + 0.1 : i >= takeoff && i < 120 ? (i - takeoff + 1) / 60 : 0
        r.pressure = i >= 18 && i < 84 ? 1 : 0
        r.lean = r.pressure * (i < 52 ? 1 : -1)
        r.slip = 6 * r.lean
        r.impact = i === 120 ? 0.8 : 0
        if (i === 120 && surface === 'lift') r.leg++
        if (i === 144 || i === 168) audio.mute()
        audio.update(r, false, false, piste)
        if ([51, 83, 119, 120].includes(i)) counts.push(shots)
      }
      t = 3
      audio.silence()
      const out = await ctx.startRendering()
      const data = out.getChannelData(0)
      const rms = (start, end) => {
        const values = data.slice(start * rate, end * rate)
        return Math.sqrt(values.reduce((sum, n) => sum + n * n, 0) / values.length)
      }
      let peak = 0
      for (let c = 0; c < 2; c++) for (const n of out.getChannelData(c)) peak = Math.max(peak, Math.abs(n))
      return {
        counts,
        samples,
        peak,
        carve: rms(0.5, 1.3),
        wind: rms(1.7, 2),
        muted: rms(2.65, 2.8),
        paused: rms(3.6, 4),
      }
    }, settings)

  let downloads = 0
  await page.route('**/*.mp3', (route) => {
    downloads++
    return route.continue()
  })
  const sled = await check({ ride: 'sled' })
  assert.equal(downloads, 0)
  assert.ok(sled.carve > 0)
  const skis = await check({ surface: 'piste' })
  assert.equal(downloads, 1)
  assert.ok(skis.samples > 0)
  assert.deepEqual(skis.counts, [1, 2, 2, 4])
  const powder = await check({ surface: 'powder' })
  const board = await check({ ride: 'board', surface: 'piste' })
  assert.deepEqual(powder.counts, skis.counts)
  assert.deepEqual(board.counts, skis.counts)
  assert.notEqual(skis.carve, powder.carve)
  assert.notEqual(skis.carve, board.carve)
  assert.deepEqual((await check({ surface: 'lift' })).counts, [1, 2, 2, 2])
  assert.deepEqual((await check({ surface: 'bump' })).counts, [1, 2, 2, 2])
  assert.deepEqual((await check({ surface: 'rail' })).counts, [0, 0, 0, 0])
  const air = await check({ surface: 'air' })
  assert.deepEqual(air.counts, [0, 0, 0, 0])
  assert.equal(air.wind, (await check({ surface: 'air', tuck: 1 })).wind)
  assert.ok(air.wind > (await check({ surface: 'air', speed: 12 })).wind)
  const ice = await check({ surface: 'ice', speed: 32, rate: 44100 })
  for (const mix of [skis, board, powder, ice, air]) {
    assert.ok(mix.peak > 0 && mix.peak < 1)
    assert.ok(mix.wind > 0 && mix.carve > 0)
    assert.ok(mix.muted < 0.00001 && mix.paused < 0.00001)
  }
  await page.route('**/*.mp3', (route) => route.abort())
  const offline = await check({ surface: 'piste' })
  assert.deepEqual(offline.counts, [0, 0, 0, 0])
  assert.ok(offline.carve > 0 && offline.paused < 0.00001)
  console.log(browser.browserType().name(), 'snow audio passed')
} finally {
  await browser.close()
  await server.close()
}
