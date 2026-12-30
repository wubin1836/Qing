// Serve website/ at localhost:18373, then run Electron tools/check-carousel.cjs.
// Exercise actual touch capture on a child image. Dispatching DOM events alone
// misses the implicit loss of pointer capture when the track takes over.
const {app, BrowserWindow} = require('electron')
const assert = require('node:assert/strict')
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const deadline = setTimeout(() => { console.error('Carousel test timeout'); app.exit(1) }, 45000)
app.whenReady().then(async () => {
  const w = new BrowserWindow({
    width: 390, height: 844, show: false,
    webPreferences: {offscreen: true, backgroundThrottling: false, sandbox: true}
  })
  const page = w.webContents
  page.setUserAgent(page.userAgent + ' QingQA')
  const base = process.argv[2] || 'http://127.0.0.1:18373'
  assert(['http://127.0.0.1:18373','https://dive.infimind.com'].includes(base))
  await w.loadURL(base + '/#shop')
  page.debugger.attach('1.3')
  const dev = (name, args) => page.debugger.sendCommand(name, args)
  await dev('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 1})
  await dev('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, mobile: true, deviceScaleFactor: 1})
  await page.executeJavaScript("document.querySelector('#demo').scrollIntoView({behavior:'instant'})")
  const bounds = () => page.executeJavaScript(`(() => {
    const rect = document.querySelector('[data-pos="0"] .actual[data-view="0"] img').getBoundingClientRect()
    const cards = [...document.querySelectorAll('[data-example]')].map(e => e.getBoundingClientRect())
    const middle = document.querySelector('[data-pos="0"]').getBoundingClientRect()
    return {current: document.querySelector('#demo').dataset.current,
      x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2),
      equal: cards.length === 3 && cards.every(r => r.height === middle.height && r.width === middle.width),
      peeking: cards.every(r => r.left < innerWidth && r.right > 0),
      centered: !scrollX && Math.abs(middle.left + middle.right - innerWidth) < 1}
  })()`)
  const send = (type, ...touchPoints) => dev('Input.dispatchTouchEvent', {type, touchPoints})
  await wait(950)
  assert.equal((await bounds()).current, 'shop')
  for (const [target, dir] of [['tim',-1], ['game',-1], ['shop',-1], ['game',1]]) {
    const {x,y} = await bounds()
    await send('touchStart', {x,y})
    for (let step = 1; step <= 6; step++) {
      await send('touchMove', {x: x + dir * step * 16, y})
      await wait(30)
    }
    await send('touchEnd')
    await wait(950)
    const result = await bounds()
    assert.equal(result.current, target)
    assert(result.centered && result.equal && result.peeking)
    console.log('Touch, equal sizing and centered layout OK', target)
  }
  page.debugger.detach()
  clearTimeout(deadline)
  app.quit()
}).catch(error => { console.error(error); app.exit(1) })
