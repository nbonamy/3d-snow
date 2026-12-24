import { snowEngine } from '@nbonamy/3d-engine-snow/vite.js'

export default {
  plugins: [snowEngine()],
  server: { proxy: { '/api': { target: 'http://127.0.0.1:8787', ws: true } } },
}
