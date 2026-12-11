import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { asset } from '../lib/asset'

gsap.registerPlugin(ScrollTrigger)

const FRAME_COUNT = 120
/** On desktop the clip finishes before the pin releases, so the last frame holds for a beat. */
const PLAY_UNTIL = 0.85

type ScrollFilmProps = {
  /** folder under public/images/films with lg/ and sm/ frame sets (000–119.webp) and poster.jpg */
  film: string
  words: [string, string]
  caption: string
  /** split: words either side of a centred piece. corners: top-left and bottom-right, for wide pieces. */
  layout?: 'split' | 'corners'
}

const frameUrl = (film: string, set: 'lg' | 'sm', i: number) =>
  asset(`images/films/${film}/${set}/${String(i).padStart(3, '0')}.webp`)

function useMedia(query: string) {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}

export function ScrollFilm({ film, words, caption, layout = 'split' }: ScrollFilmProps) {
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const mobile = useMedia('(max-width: 767px)')
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const leftRef = useRef<HTMLSpanElement>(null)
  const rightRef = useRef<HTMLSpanElement>(null)
  const captionRef = useRef<HTMLParagraphElement>(null)
  const poster = asset(`images/films/${film}/poster.jpg`)

  useEffect(() => {
    if (reduced) return
    const section = sectionRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!section || !canvas || !ctx) return

    const frames: HTMLImageElement[] = []
    let current = 0
    let silk: [number, number, number] = [236, 227, 211]
    const rgba = (a: number) => `rgb(${silk[0]} ${silk[1]} ${silk[2]} / ${a})`

    // the clip dissolves into the colour of the frame's own border
    const sampleSilk = (img: HTMLImageElement) => {
      const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      if (!probe) return
      const pw = 32
      const ph = 18
      probe.canvas.width = pw
      probe.canvas.height = ph
      probe.drawImage(img, 0, 0, pw, ph)
      const d = probe.getImageData(0, 0, pw, ph).data
      let r = 0, g = 0, b = 0, n = 0
      for (let y = 0; y < ph; y++) {
        for (let x = 0; x < pw; x++) {
          if (x > 1 && x < pw - 2 && y > 1 && y < ph - 2) continue
          const p = (y * pw + x) * 4
          r += d[p]
          g += d[p + 1]
          b += d[p + 2]
          n++
        }
      }
      silk = [Math.round(r / n), Math.round(g / n), Math.round(b / n)]
      section.style.backgroundColor = rgba(1)
    }

    const fade = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const grad = ctx.createLinearGradient(x0, y0, x1, y1)
      grad.addColorStop(0, rgba(1))
      grad.addColorStop(1, rgba(0))
      ctx.fillStyle = grad
      ctx.fillRect(rx, ry, rw, rh)
    }

    // Phone: cover-fit inside its own 3:2 box. Desktop: the clip is held to about 80% of the
    // screen so the piece never fills it, and its edges dissolve into the silk colour.
    const draw = () => {
      let i = current
      while (i > 0 && !(frames[i]?.complete && frames[i].naturalWidth)) i--
      const img = frames[i]
      if (!img?.complete || !img.naturalWidth) return
      const { width: cw, height: ch } = canvas
      const iw = img.naturalWidth
      const ih = img.naturalHeight
      const cover = Math.max(cw / iw, ch / ih)
      const scale = mobile ? cover : Math.min(cover, (ch * 0.8) / ih, (cw * 0.84) / iw)
      const w = iw * scale
      const h = ih * scale
      const x = (cw - w) / 2
      const y = (ch - h) / 2
      ctx.imageSmoothingQuality = 'high'
      if (!mobile) {
        ctx.fillStyle = rgba(1)
        ctx.fillRect(0, 0, cw, ch)
      }
      ctx.drawImage(img, x, y, w, h)
      if (!mobile && scale < cover) {
        const fy = h * 0.16
        const fx = w * 0.1
        fade(0, y, 0, y + fy, x, y, w, fy)
        fade(0, y + h, 0, y + h - fy, x, y + h - fy, w, fy)
        fade(x, 0, x + fx, 0, x, y, fx, h)
        fade(x + w, 0, x + w - fx, 0, x + w - fx, y, fx, h)
      }
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const resize = () => {
      canvas.width = Math.round(canvas.clientWidth * dpr)
      canvas.height = Math.round(canvas.clientHeight * dpr)
      draw()
    }

    const set = canvas.clientWidth * dpr > 1100 ? 'lg' : 'sm'
    const load = () => {
      for (let i = 0; i < FRAME_COUNT; i++) {
        const img = new Image()
        img.decoding = 'async'
        img.src = frameUrl(film, set, i)
        img.onload = () => {
          if (i === 0) sampleSilk(img)
          if (i <= current) draw()
        }
        frames.push(img)
      }
    }

    // frames are only fetched once the section is about a screen away
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect()
          load()
        }
      },
      { rootMargin: '120% 0px' },
    )
    io.observe(section)

    resize()
    window.addEventListener('resize', resize)

    const playUntil = mobile ? 1 : PLAY_UNTIL
    const gctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: mobile ? canvas : section,
          start: mobile ? 'top 85%' : 'top top',
          end: mobile ? 'bottom 20%' : 'bottom bottom',
          // Lenis already smooths the scroll; a second lag here is what made it feel slow
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const next = Math.min(FRAME_COUNT - 1, Math.round((self.progress / playUntil) * (FRAME_COUNT - 1)))
            if (next !== current) {
              current = next
              draw()
            }
          },
        },
      })
      if (!mobile) {
        tl.to(leftRef.current, { xPercent: -12, yPercent: -4 }, 0)
          .to(rightRef.current, { xPercent: 12, yPercent: 4 }, 0)
          .fromTo(captionRef.current, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.12 }, 0.7)
      }
    }, section)

    return () => {
      io.disconnect()
      window.removeEventListener('resize', resize)
      gctx.revert()
      frames.forEach((f) => (f.onload = null))
    }
  }, [reduced, mobile, film])

  const media = (
    <>
      <img
        src={poster}
        alt=""
        aria-hidden="true"
        loading="lazy"
        width={1600}
        height={900}
        className="absolute inset-0 h-full w-full object-cover"
      />
      {reduced ? null : <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />}
    </>
  )

  if (mobile) {
    return (
      <section ref={sectionRef} data-film className="bg-[#ece3d3] py-14 text-[var(--ink)]">
        <h2 className="shell type-head m-0 text-[clamp(2.25rem,10vw,3rem)]">
          {words[0]} {words[1]}
        </h2>
        <div className="relative mt-6 aspect-[3/2] w-full overflow-hidden">{media}</div>
        <p ref={captionRef} className="shell type-small m-0 mt-4 text-[var(--ink)]">
          {caption}
        </p>
      </section>
    )
  }

  const corners = layout === 'corners'
  const word = 'type-hero block text-[clamp(3.5rem,9vw,9.5rem)] will-change-transform'

  return (
    <section
      ref={sectionRef}
      data-film
      className={`relative bg-[#ece3d3] text-[var(--ink)] ${reduced ? 'h-[100svh]' : 'h-[200svh]'}`}
    >
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {media}

        <h2
          className={`pointer-events-none absolute inset-x-0 m-0 ${
            corners ? 'top-[7%] bottom-[12%]' : 'top-1/2 -translate-y-1/2'
          }`}
        >
          <span
            className={`shell flex h-full ${
              corners ? 'flex-col justify-between' : 'flex-row items-center justify-between'
            }`}
          >
            <span ref={leftRef} className={word}>
              {words[0]}
            </span>
            <span ref={rightRef} className={`${word} ${corners ? 'self-end' : ''}`}>
              {words[1]}
            </span>
          </span>
        </h2>

        <div className="shell absolute inset-x-0 bottom-0 pb-10">
          <p ref={captionRef} className="type-small m-0 text-[var(--ink)]" style={reduced ? undefined : { opacity: 0 }}>
            {caption}
          </p>
        </div>
      </div>
    </section>
  )
}
