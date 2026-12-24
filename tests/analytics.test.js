import assert from 'node:assert/strict'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { trackRuns } from '../src/analytics.js'

function spy(events) {
  return {
    analytics(game) {
      events.push(game)
      return {
        start: (options) => events.push(options),
        pause: () => events.push('pause'),
        resume: () => events.push('resume'),
        finish: () => events.push('finish'),
        quit: () => events.push('quit'),
      }
    },
  }
}

test('slow analytics load preserves attempts, retries and only the allowed fields', async () => {
  const events = []
  const { promise, resolve } = Promise.withResolvers()
  const track = trackRuns('alpenglow', promise)
  const rider = { mode: 'freestyle', name: 'ABC', time: 0, course: { id: 'park' } }
  track('welcome')
  track('loading')
  track('riding', rider)
  track('paused')
  track('riding', rider)
  track('riding', { ...rider })
  track('finished')
  track('finished')
  track('welcome')
  resolve(spy(events))
  await setImmediate()
  assert.deepEqual(events, [
    'alpenglow',
    { mode: 'freestyle', multiplayer: false },
    'pause',
    'resume',
    { mode: 'freestyle', multiplayer: false },
    'finish',
  ])
})

test('only count actual multiplayer starts and resume after reconnect or a shared pause', async () => {
  const events = []
  const track = trackRuns('alpenglow', Promise.resolve(spy(events)))
  const rider = { mode: 'race' }
  track('loading')
  track('countdown')
  track('paused')
  track('welcome')
  track('countdown')
  track('riding', rider, true)
  track('paused')
  track('paused')
  track('countdown')
  track('riding', rider, true)
  track('welcome')
  track('welcome')
  await setImmediate()
  assert.deepEqual(events, ['alpenglow', { mode: 'race', multiplayer: true }, 'pause', 'resume', 'quit'])
})

test('exploring across lift exits is one outing until a different run loads', async () => {
  const events = []
  const track = trackRuns('serre-che', Promise.resolve(spy(events)))
  const rider = { mode: 'explore', leg: 0 }
  track('riding', rider)
  rider.leg++
  track('riding', rider)
  track('paused')
  track('loading')
  track('riding', { mode: 'freeride' })
  await setImmediate()
  assert.deepEqual(events, [
    'serre-che',
    { mode: 'explore', multiplayer: false },
    'pause',
    'quit',
    { mode: 'freeride', multiplayer: false },
  ])
})

test('an unavailable module or a failing tracker cannot interrupt a ride', async () => {
  const fail = () => { throw Error('offline') }
  for (const source of [
    Promise.reject(Error('offline')),
    Promise.resolve({ analytics: fail }),
    Promise.resolve({ analytics: () => ({ start: fail, finish: fail }) }),
  ]) {
    const track = trackRuns('alpenglow', source)
    track('riding', { mode: 'freeride' })
    track('finished')
  }
  await setImmediate()
})
