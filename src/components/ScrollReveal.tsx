import { useEffect } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const TARGETS = 'h2, h3, p, li, img, .btn'
/** Sections with their own scroll choreography or canvas stages keep their own motion. */
const SKIP = '#top, [data-film], #diamonds-by-the-yard, #stud-try-on, [role="dialog"]'

/**
 * Staggered rise-in for the parts of every section as it enters. The start state is only
 * applied from script, so nothing stays hidden if this never runs.
 */
export function ScrollReveal() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const ctx = gsap.context(() => {
      const all = Array.from(document.querySelectorAll<HTMLElement>(`.page section ${TARGETS.split(', ').join(', .page section ')}`))
      const els = all.filter((el) => !el.closest(SKIP) && !all.some((o) => o !== el && o.contains(el)))
      const below = els.filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.9)

      gsap.set(below, { opacity: 0, y: 24 })
      ScrollTrigger.batch(below, {
        start: 'top 88%',
        once: true,
        onEnter: (batch) =>
          gsap.to(batch, {
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: 'power3.out',
            stagger: 0.07,
            overwrite: true,
            clearProps: 'transform,opacity',
          }),
      })
    })

    return () => ctx.revert()
  }, [])

  return null
}
