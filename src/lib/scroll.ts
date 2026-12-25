import Lenis from 'lenis'
import { gsap, ScrollTrigger, calm } from './motion'

const KEY = 'scroll'
let lenis: Lenis | null = null

/** Drop any glide still running, so the next jump is not pulled back. */
export function halt() { if (lenis && !lenis.isStopped) { lenis.stop(); lenis.start() } }

/** Hold the page still under the video dialog. */
export function lockScroll(on: boolean) {
  document.documentElement.classList.toggle('locked', on)
  if (on) lenis?.stop()
  else lenis?.start()
}

const saveScroll = () => { try { sessionStorage.setItem(KEY, String(scrollY)) } catch { /* storage blocked */ } }

/** The browser looks for the hash or the old position before the page has any height, so both are applied here. */
function openAtTarget() {
  if (scrollY > 0) return
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  let saved: string | null = null
  try { saved = nav?.type === 'reload' ? sessionStorage.getItem(KEY) : null } catch { /* storage blocked */ }
  if (saved !== null) scrollTo(0, Number(saved))
  else document.getElementById(location.hash.slice(1))?.scrollIntoView()
}

export function startScroll() {
  const tick = (t: number) => lenis?.raf(t * 1000)
  if (!calm()) {
    lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1 })
    lenis.on('scroll', ScrollTrigger.update)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
  }
  let dead = false
  document.fonts.ready.then(() => { if (dead) return; ScrollTrigger.refresh(); openAtTarget() })
  addEventListener('pagehide', saveScroll)
  return () => { dead = true; removeEventListener('pagehide', saveScroll); gsap.ticker.remove(tick); lenis?.destroy(); lenis = null }
}
