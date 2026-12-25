// Browser checks on dist/. Run after a build.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { port: 0 } })
const url = server.resolvedUrls.local[0]
const browsers = []
const launch = async (...args) => { const b = await chromium.launch({ args }); browsers.push(b); return b }
const open = async (browser, path = '') => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.route(/youtube|ytimg/, (r) => r.abort())
  await page.goto(url + path)
  await page.locator('.hero .hold:enabled').waitFor({ state: 'attached' }).catch(() => {})
  return page
}
const until = (page, test, claim) => page.waitForFunction(test, null, { timeout: 15000 }).catch(() => assert.fail(claim))
/** Lit pixels on the lights canvas, read in the frame that drew them. */
const litAt = async (page, id) => {
  await page.evaluate((id) => scrollTo(0, document.getElementById(id).offsetTop + 60), id)
  await page.waitForTimeout(4000)
  return page.evaluate(() => new Promise((done) => requestAnimationFrame(() => {
    const src = document.querySelector('.lights'), c = document.createElement('canvas')
    c.width = src.width; c.height = src.height
    const g = c.getContext('2d')
    g.drawImage(src, 0, 0)
    done(g.getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 4 === 3 && v > 20).length)
  })))
}

try {
  const plain = await open(await launch('--disable-3d-apis', '--disable-gpu'))
  assert.ok((await plain.innerText('main')).length > 5000, 'the page renders without WebGL')

  const browser = await launch('--use-angle=swiftshader', '--enable-unsafe-swiftshader')
  const hash = await open(browser, '#padding')
  await until(hash, () => Math.abs(document.getElementById('padding').getBoundingClientRect().top) < 5, 'a chapter link opens its chapter')
  const lit = await litAt(hash, 'padding')
  assert.ok(lit > 1000, 'the tanks are drawn')
  await hash.evaluate(() => scrollTo(0, 30000))
  await hash.waitForTimeout(500)
  await hash.reload()
  await until(hash, () => scrollY > 29000, 'a reload keeps the place')

  const page = await open(browser)
  const button = page.locator('.hero .hold')
  // Beside the label: a press on the label itself loses its click when the text changes.
  await button.hover({ position: { x: 40, y: 20 } })
  await page.mouse.down()
  await button.filter({ hasText: 'Put them back' }).waitFor({ timeout: 30000 })
  await page.mouse.up()
  await page.waitForTimeout(1500)
  assert.match(await button.innerText(), /put them back/i, 'letting go keeps the goals erased')
  await button.press('Enter', { delay: 80 })
  await until(page, () => /^0\b/.test(document.querySelector('.tally dd').innerText), 'Enter puts every goal back')
  await button.hover({ position: { x: 40, y: 20 } })
  await page.mouse.down()
  await button.filter({ hasText: 'Put them back' }).waitFor({ timeout: 30000 })
  await page.mouse.up()
  const after = await litAt(page, 'padding')
  assert.ok(after > lit * 0.85, `later chapters keep their lights: ${after} of ${lit}`)
  console.log('smoke: ok')
} finally {
  await Promise.all(browsers.map((b) => b.close()))
  await server.close()
}
