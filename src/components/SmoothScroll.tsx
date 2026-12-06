import { useEffect, type ReactNode } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger)

/**
 * ScrollTrigger caches the scroller proxy's functions, so they must read the *current* Lenis
 * instance (StrictMode / HMR remounts create a new one and destroy the old).
 */
let activeLenis: Lenis | null = null

type SmoothScrollProps = {
  children: ReactNode
}

export function SmoothScroll({ children }: SmoothScrollProps) {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return

    const lenis = new Lenis({
      lerp: 0.1, // softer catch-up: smoother, more premium-feeling scroll
      wheelMultiplier: 1.05,
      touchMultiplier: 1.15,
      smoothWheel: true,
      // Let horizontal scrollers (catalog, product shots) take sideways trackpad swipes.
      // Without this Lenis eats any swipe with a sliver of vertical delta, so moving
      // back through a carousel fights the page scroll.
      allowNestedScroll: true,
    })

    activeLenis = lenis
    lenis.on('scroll', ScrollTrigger.update)

    ScrollTrigger.scrollerProxy(document.documentElement, {
      scrollTop(value) {
        if (arguments.length && typeof value === 'number') {
          if (activeLenis) activeLenis.scrollTo(value, { immediate: true })
          else window.scrollTo(0, value)
        }
        return activeLenis ? activeLenis.scroll : window.scrollY
      },
      getBoundingClientRect() {
        return {
          top: 0,
          left: 0,
          width: window.innerWidth,
          height: window.innerHeight,
        }
      },
    })

    ScrollTrigger.defaults({ scroller: document.documentElement })
    ScrollTrigger.refresh()

    const tick = (time: number) => {
      lenis.raf(time * 1000)
    }

    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(500)

    return () => {
      gsap.ticker.remove(tick)
      ScrollTrigger.defaults({ scroller: undefined })
      if (activeLenis === lenis) activeLenis = null
      lenis.destroy()
      ScrollTrigger.refresh()
    }
  }, [])

  return children
}
