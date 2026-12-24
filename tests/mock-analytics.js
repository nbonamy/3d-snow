// Browser checks can run against the public site. Never count them as plays.
export async function mockAnalytics(page) {
  await page.route('**/api/analytics.js*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `
        export function analytics(game) {
          const events = window.runEvents ??= []
          events.push(game)
          return {
            start: options => events.push(options),
            pause: () => events.push('pause'),
            resume: () => events.push('resume'),
            finish: () => events.push('finish'),
            quit: () => events.push('quit'),
          }
        }`,
    }),
  )
  return () => page.evaluate(() => window.runEvents)
}
