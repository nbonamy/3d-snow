const url = '/api/analytics.js'

// Use the local rider only as an identity. A restart replaces it, while
// a pause, lift or reconnect keeps the same run even before the first tick.
export function trackRuns(game, source = import(/* @vite-ignore */ url)) {
  const client = source.then(({ analytics }) => analytics(game)).catch(() => null)
  function send(method, options) {
    client.then((api) => api?.[method](options)).catch(() => {})
  }

  let current, paused
  return (state, rider, multiplayer = false) => {
    if (state === 'riding' && rider) {
      // The shared client closes an unfinished attempt on the next start.
      if (current !== rider) send('start', { mode: rider.mode, multiplayer })
      else if (paused) send('resume')
      current = rider
      paused = false
    } else if (current && state === 'paused' && !paused) {
      send('pause')
      paused = true
    } else if (current && (state === 'finished' || state === 'welcome' || state === 'loading')) {
      send(state === 'finished' ? 'finish' : 'quit')
      current = null
    }
  }
}
