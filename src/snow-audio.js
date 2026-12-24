// Start and duration in seconds in the edited Sound pack. Loops include
// matching audio outside both ends so the decoded seam can be blended.
const clips = {
  air: [0.22, 6.908, true],
  packed: [7.428, 4.0975, true],
  grit: [11.8255, 2.196729, true],
  soft: [14.322229, 3.786938, true],
  cut0: [18.289167, 0.867],
  cut1: [19.216167, 0.79],
  cut2: [20.066167, 0.82],
  cut3: [20.946167, 0.82],
  plume0: [21.826167, 0.972],
  plume1: [22.858167, 0.989],
  plume2: [23.907167, 1.004],
  plume3: [24.971167, 1.035],
  hit0: [26.066167, 0.557],
  hit1: [26.683167, 0.512],
  hit2: [27.255167, 0.594],
}

async function samples(ctx) {
  const response = await fetch(new URL('./snow.mp3', import.meta.url))
  if (!response.ok) throw Error('Snow samples unavailable')
  const track = await ctx.decodeAudioData(await response.arrayBuffer())
  const rate = track.sampleRate
  const fade = Math.round(0.059 * rate)
  const buffers = {}
  for (const [name, [start, duration, loop]] of Object.entries(clips)) {
    const n = Math.round(duration * rate)
    const pos = Math.round(start * rate)
    if (pos + n + (loop ? fade : 0) > track.length) throw Error('Incomplete snow samples')
    const buffer = ctx.createBuffer(name === 'air' ? 2 : 1, n, rate)
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const data = track.getChannelData(c)
      const pcm = buffer.getChannelData(c)
      pcm.set(data.subarray(pos, pos + n))
      if (loop) {
        for (let i = 0; i < fade; i++) {
          const f = 0.5 - 0.5 * Math.cos((Math.PI * i) / fade)
          pcm[i] = f * pcm[i] + (1 - f) * data[pos + n + i]
        }
      }
    }
    buffers[name] = buffer
  }
  return buffers
}

const cutOrder = [0, 1, 2, 3, 1, 3, 0, 2, 1, 0, 3, 2]
const cutGain = [0.78, 0.9, 1.08, 0.88]
const plumeGain = [0.63, 0.48, 0.64, 0.75]

export async function snowAudio(ctx, output) {
  const buffers = await samples(ctx)
  const bus = ctx.createGain()
  const contact = ctx.createGain()
  const turning = ctx.createStereoPanner()
  bus.gain.value = 0
  turning.connect(contact).connect(bus).connect(output)

  function loop(name, destination) {
    const src = ctx.createBufferSource()
    const gain = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    src.buffer = buffers[name]
    src.loop = true
    filter.type = 'lowpass'
    filter.Q.value = -4
    gain.gain.value = 0
    src.connect(filter).connect(gain).connect(destination)
    src.start()
    return (level, rate, cutoff, tau = 0.04) => {
      const t = ctx.currentTime
      gain.gain.setTargetAtTime(level, t, tau)
      src.playbackRate.setTargetAtTime(rate, t, 0.12)
      filter.frequency.setTargetAtTime(cutoff, t, 0.07)
    }
  }
  const wind = loop('air', bus)
  const glide = loop('packed', contact)
  const edge = loop('grit', turning)
  const soft = loop('soft', turning)
  const voices = new Set()

  function play(name, level, rate, pan) {
    const src = ctx.createBufferSource()
    const gain = ctx.createGain()
    const stereo = ctx.createStereoPanner()
    src.buffer = buffers[name]
    src.playbackRate.value = rate
    stereo.pan.value = pan
    gain.gain.value = level
    src.connect(gain).connect(stereo).connect(contact)
    src.onended = () => {
      voices.delete(src)
      stereo.disconnect()
    }
    voices.add(src)
    src.start(ctx.currentTime)
  }

  let rider,
    leg,
    elapsed,
    flying,
    loaded,
    lastCut,
    index = 0
  function reset() {
    rider = null
    flying = loaded = 0
    lastCut = -2
    for (const voice of voices) voice.stop(ctx.currentTime + 0.075)
  }

  function update(r, brake, piste) {
    // Lifts and recovery can move the same rider without resetting the clock.
    if (r !== rider || leg !== r.leg || r.time < elapsed || r.time > elapsed + 0.3) reset()
    if (r === rider && elapsed === r.time) return
    const t = ctx.currentTime
    const speed = Math.min(1.38, r.speed / 24)
    const contactSpeed = Math.min(speed, 0.99)
    const carving = Math.sqrt(contactSpeed)
    const skis = r.ride === 'skis'
    const slip = Math.min(1, Math.abs(r.slip) / 6.7)
    const side = -Math.tanh(r.slip * 0.21 + r.lean)
    const scrape = Math.min(1, r.pressure * 0.43 + slip * 0.48 + Math.abs(r.lean) * 0.24 + (brake ? 0.65 : 0))
    const hard = r.ice || piste?.contains(r.x, r.s, r.course)
    const pitch = (skis ? 1.07 : 0.93) * (0.81 + 0.26 * speed)
    const powder = (hard ? 0.17 : 0.5) * contactSpeed + (hard ? 0.25 : 0.85) * scrape * carving
    const bite = (r.ice ? 0.17 : hard ? 0.055 : 0.024) + scrape * (r.ice ? 0.95 : hard ? 0.99 : 0.37)

    if (!rider) bus.gain.setTargetAtTime(1.2, t, 0.02)
    contact.gain.setTargetAtTime(r.air ? 0 : 1, t, r.air ? 0.022 : 0.008)
    turning.pan.setTargetAtTime(side * 0.53, t, 0.07)
    // Tucking affects air through speed alone. Only wind carries over a jump.
    wind(0.62 * (0.55 * speed + 0.45 * Math.sqrt(speed)), 0.79 + 0.26 * speed, 1080 + 2170 * speed, 0.21)
    glide(
      (hard ? 0.49 : 0.27) * contactSpeed,
      pitch,
      r.ice ? 12800 : hard ? 4400 + 4100 * speed : 4700,
      0.064,
    )
    soft(
      (powder + 0.58 * r.impact) * (r.ice ? 0.1 : 1),
      pitch * 0.9,
      hard ? 1590 : 3750 + 1900 * scrape,
      0.059,
    )
    edge(
      carving * bite,
      pitch * (r.ice ? 1.4 : 1) + 0.11 * slip,
      r.ice ? 13000 : hard ? 4900 + 5300 * slip : 3750,
    )

    const spray = hard ? 'cut' : 'plume'
    if (!r.air && flying > 0.1) {
      const force = r.impact
      const hit = !hard ? 'hit1' : force > 0.68 ? 'hit0' : 'hit2'
      play(hit, 0.18 + force * 0.53, (skis ? 1.12 : 0.94) - 0.15 * force, 0.08 * side)
      play(spray + (index++ % 4), 0.12 + force * 0.32, pitch, 0.18 * side)
      lastCut = r.time
    }
    // One bite per loaded edge. A held turn sustains the loops above.
    const sign = brake ? 2 : Math.sign(Math.abs(r.slip) > 0.5 ? r.slip : r.lean)
    if (scrape < 0.25 || r.air) loaded = 0
    if (!r.air && speed > 0.18 && scrape > 0.52 && sign && sign !== loaded && r.time - lastCut > 0.24) {
      const id = cutOrder[index++ % cutOrder.length]
      loaded = sign
      lastCut = r.time
      const strength = carving * (brake ? 1.12 : 0.85 + 0.15 * slip)
      play(spray + id, strength * (hard ? cutGain : plumeGain)[id], pitch * (0.94 + 0.036 * id), 0.57 * side)
    }
    rider = r
    leg = r.leg
    elapsed = r.time
    flying = r.air
  }

  function silence() {
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.012)
    reset()
  }
  return { update, silence }
}
