import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { asset } from '../lib/asset'
import {
  bustFrameSrc,
  dbtyConfig,
  dbtyShapes,
  formatCarat,
  formatSelection,
  fullPhotoKey,
  pendantDisplayWidthPx,
  type DbtyMetalId,
  type DbtyShape,
  type DbtyShapeId,
} from '../data/diamondsByTheYard'

gsap.registerPlugin(ScrollTrigger)

function withAlpha(rgba: string, alpha: number): string {
  if (rgba.startsWith('rgba')) return rgba.replace(/,\s*[\d.]+\)$/, `, ${alpha})`)
  return rgba
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed ${src}`))
    img.src = src
  })
}

function preferSrc(primary: string): string {
  return asset(primary)
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
) {
  const iar = img.naturalWidth / img.naturalHeight
  const bar = w / h
  let dw = w
  let dh = h
  let dx = 0
  let dy = 0
  if (iar > bar) {
    dh = h
    dw = h * iar
    dx = (w - dw) / 2
  } else {
    dw = w
    dh = w / iar
    dy = (h - dh) / 2
  }
  ctx.drawImage(img, dx, dy, dw, dh)
  return { dx, dy, dw, dh }
}

function applyColorMatch(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  const cfg = dbtyConfig.colorMatch
  const image = ctx.getImageData(0, 0, width, height)
  const data = image.data
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 8) continue
    let r = data[i] / 255
    let g = data[i + 1] / 255
    let b = data[i + 2] / 255
    r = (r - 0.5) * cfg.contrast + 0.5
    g = (g - 0.5) * cfg.contrast + 0.5
    b = (b - 0.5) * cfg.contrast + 0.5
    r *= cfg.brightness
    g *= cfg.brightness
    b *= cfg.brightness
    const gray = 0.299 * r + 0.587 * g + 0.114 * b
    r = gray + (r - gray) * cfg.saturate
    g = gray + (g - gray) * cfg.saturate
    b = gray + (b - gray) * cfg.saturate
    r += cfg.warmth * 0.5
    g += cfg.warmth * 0.2
    b -= cfg.warmth * 0.1
    data[i] = Math.max(0, Math.min(255, r * 255))
    data[i + 1] = Math.max(0, Math.min(255, g * 255))
    data[i + 2] = Math.max(0, Math.min(255, b * 255))
  }
  ctx.putImageData(image, 0, 0)
}

function addGrain(ctx: CanvasRenderingContext2D, width: number, height: number, opacity: number) {
  if (opacity <= 0) return
  const image = ctx.getImageData(0, 0, width, height)
  const data = image.data
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 12) continue
    const n = (Math.random() - 0.5) * 255 * opacity
    data[i] = Math.max(0, Math.min(255, data[i] + n))
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n))
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n))
  }
  ctx.putImageData(image, 0, 0)
}

function drawLayeredNecklace(
  ctx: CanvasRenderingContext2D,
  bust: HTMLImageElement,
  chain: HTMLImageElement | null,
  pendant: HTMLImageElement | null,
  shape: DbtyShape,
  carat: number,
  cssW: number,
  cssH: number,
  progressLayout: { scale: number; xPercent: number; yPercent: number },
  jewelryAlpha: number,
  debug: boolean,
) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = Math.round(cssW * dpr)
  const h = Math.round(cssH * dpr)
  ctx.canvas.width = w
  ctx.canvas.height = h
  ctx.canvas.style.width = `${cssW}px`
  ctx.canvas.style.height = `${cssH}px`
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, w, h)

  ctx.save()
  const cx = w / 2 + (progressLayout.xPercent / 100) * w
  const cy = h / 2 + (progressLayout.yPercent / 100) * h
  ctx.translate(cx, cy)
  ctx.scale(progressLayout.scale, progressLayout.scale)
  ctx.translate(-w / 2, -h / 2)

  const cover = drawCover(ctx, bust, w, h)

  const ax = cover.dx + cover.dw * dbtyConfig.pendantAnchor.x
  const ay = cover.dy + cover.dh * dbtyConfig.pendantAnchor.y

  if (jewelryAlpha <= 0.01) {
    ctx.restore()
    return
  }

  ctx.save()
  ctx.globalAlpha = Math.min(1, Math.max(0, jewelryAlpha))

  if (chain) {
    const chainW = cover.dw * (dbtyConfig.chain.widthPercent / 100)
    const chainH = chainW * (chain.naturalHeight / chain.naturalWidth)
    const chainCx =
      ax + (dbtyConfig.chain.offsetXPercent / 100) * cover.dw
    const chainCy =
      ay +
      (dbtyConfig.chain.offsetYPercent / 100) * cover.dh -
      (dbtyConfig.chain.anchor.y - 0.5) * chainH
    const left = chainCx - dbtyConfig.chain.anchor.x * chainW
    const top = chainCy - 0.5 * chainH

    const sh = dbtyConfig.contactShadow
    ctx.save()
    ctx.shadowColor = withAlpha(sh.color, sh.opacity * 0.7)
    ctx.shadowBlur = sh.blurPx * dpr
    ctx.shadowOffsetX = sh.offsetXPx * dpr
    ctx.shadowOffsetY = sh.offsetYPx * dpr
    if (dbtyConfig.softness.blurPx > 0) {
      ctx.filter = `blur(${dbtyConfig.softness.blurPx * dpr}px)`
    }
    ctx.drawImage(chain, left, top, chainW, chainH)
    ctx.restore()
  }

  if (pendant) {
    const pendW = pendantDisplayWidthPx(shape, carat, cover.dw / dpr) * dpr
    const pendH = pendW * (pendant.naturalHeight / pendant.naturalWidth)
    const bailX = shape.bail.x * pendW
    const bailY = shape.bail.y * pendH

    const pad = Math.ceil(12 * dpr)
    const off = document.createElement('canvas')
    off.width = Math.ceil(pendW) + pad * 2
    off.height = Math.ceil(pendH) + pad * 2
    const octx = off.getContext('2d')
    if (octx) {
      const sh = dbtyConfig.contactShadow
      const sil = document.createElement('canvas')
      sil.width = off.width
      sil.height = off.height
      const sctx = sil.getContext('2d')
      if (sctx) {
        sctx.drawImage(pendant, pad, pad, pendW, pendH)
        sctx.globalCompositeOperation = 'source-in'
        sctx.fillStyle = withAlpha(sh.color, 1)
        sctx.fillRect(0, 0, sil.width, sil.height)
        octx.save()
        octx.globalAlpha = sh.opacity
        octx.filter = `blur(${sh.blurPx * dpr}px)`
        octx.drawImage(sil, sh.offsetXPx * dpr, sh.offsetYPx * dpr)
        octx.restore()
      }

      const under = document.createElement('canvas')
      under.width = off.width
      under.height = off.height
      const uctx = under.getContext('2d')
      if (uctx) {
        uctx.drawImage(pendant, pad, pad, pendW, pendH)
        uctx.globalCompositeOperation = 'source-in'
        uctx.fillStyle = 'rgb(176,178,182)'
        uctx.fillRect(0, 0, under.width, under.height)
        octx.drawImage(under, 0, 0)
      }

      octx.save()
      if (dbtyConfig.softness.blurPx > 0) {
        octx.filter = `blur(${dbtyConfig.softness.blurPx * dpr}px)`
      }
      octx.drawImage(pendant, pad, pad, pendW, pendH)
      octx.restore()
      applyColorMatch(octx, off.width, off.height)
      addGrain(octx, off.width, off.height, dbtyConfig.softness.grainOpacity)

      ctx.save()
      ctx.translate(ax, ay)
      const { rotateDeg, skewXDeg, skewYDeg } = dbtyConfig.perspective
      ctx.rotate((rotateDeg * Math.PI) / 180)
      ctx.transform(
        1,
        Math.tan((skewYDeg * Math.PI) / 180),
        Math.tan((skewXDeg * Math.PI) / 180),
        1,
        0,
        0,
      )
      ctx.translate(-bailX - pad, -bailY - pad)
      ctx.drawImage(off, 0, 0)
      ctx.restore()
    }

    if (debug || dbtyConfig.debug) {
      ctx.save()
      ctx.globalAlpha = 1
      ctx.strokeStyle = 'rgba(255,40,40,0.95)'
      ctx.lineWidth = 2 * dpr
      ctx.beginPath()
      ctx.arc(ax, ay, 6 * dpr, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(80,180,255,0.9)'
      ctx.strokeRect(ax - bailX, ay - bailY, pendW, pendH)
      ctx.restore()
    }
  }

  ctx.restore()
  ctx.restore()
}

export function DiamondsByTheYard() {
  const sectionRef = useRef<HTMLElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const framesRef = useRef<(HTMLImageElement | null)[]>([])
  const frameProgress = useRef({ t: 0 })
  const layoutProgress = useRef({
    scale: dbtyConfig.bust.startScale,
    xPercent: dbtyConfig.bust.startXPercent,
    yPercent: dbtyConfig.bust.startYPercent,
  })
  const jewelryOpacity = useRef({ v: 0 })

  const [shapeId, setShapeId] = useState<DbtyShapeId>('round')
  const [carat, setCarat] = useState(3)
  const [metalId, setMetalId] = useState<DbtyMetalId>('yellow-gold')
  const [debug, setDebug] = useState(false)
  const [ready, setReady] = useState(false)
  const [configOpen, setConfigOpen] = useState(false)

  const chainRef = useRef<HTMLImageElement | null>(null)
  const pendantCache = useRef<Map<string, HTMLImageElement>>(new Map())

  const shape = useMemo(
    () => dbtyShapes.find((s) => s.id === shapeId) ?? dbtyShapes[0],
    [shapeId],
  )

  useEffect(() => {
    if (!shape.carats.includes(carat)) setCarat(shape.carats[Math.floor(shape.carats.length / 2)] ?? shape.carats[0])
  }, [shape, carat])

  // Load first bust frame immediately; rest lazy
  useEffect(() => {
    let cancelled = false
    const count = dbtyConfig.bust.frameCount
    framesRef.current = Array.from({ length: count }, () => null)

    const loadFrame = async (i: number) => {
      if (framesRef.current[i]) return framesRef.current[i]
      try {
        const img = await loadImage(preferSrc(bustFrameSrc(i)))
        if (!cancelled) framesRef.current[i] = img
        return img
      } catch {
        return null
      }
    }

    void (async () => {
      await loadFrame(0)
      if (cancelled) return
      setReady(true)
      // progressive load remainder
      for (let i = 1; i < count; i += 1) {
        if (cancelled) return
        await loadFrame(i)
      }
      // preload jewelry after frames start
      try {
        chainRef.current = await loadImage(preferSrc(dbtyConfig.chain.src))
      } catch {
        /* optional */
      }
      await Promise.all(
        dbtyShapes.map(async (s) => {
          try {
            const img = await loadImage(preferSrc(s.pendantSrc))
            pendantCache.current.set(s.id, img)
          } catch {
            /* optional */
          }
        }),
      )
    })()

    return () => {
      cancelled = true
    }
  }, [])

  const paint = () => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return
    const rect = stage.getBoundingClientRect()
    if (rect.width < 2) return

    const count = dbtyConfig.bust.frameCount
    const t = frameProgress.current.t
    const idx = Math.min(count - 1, Math.max(0, Math.round(t * (count - 1))))
    const bust =
      framesRef.current[idx] ??
      framesRef.current.find(Boolean) ??
      framesRef.current[0]
    if (!bust) return

    const fullKey = fullPhotoKey(shape.id, carat, metalId)
    const fullSrc = dbtyConfig.fullPhotos[fullKey]
    // Full photo path: draw as cover when jewelry visible
    if (fullSrc && jewelryOpacity.current.v > 0.95) {
      const cached = pendantCache.current.get(`full-${fullKey}`)
      if (cached) {
        drawLayeredNecklace(
          ctx,
          cached,
          null,
          null,
          shape,
          carat,
          rect.width,
          rect.height,
          layoutProgress.current,
          1,
          debug,
        )
        return
      }
    }

    const pendant = pendantCache.current.get(shape.id) ?? null
    const chain = chainRef.current

    drawLayeredNecklace(
      ctx,
      bust,
      chain,
      pendant,
      shape,
      carat,
      rect.width,
      rect.height,
      layoutProgress.current,
      jewelryOpacity.current.v,
      debug,
    )
  }

  useEffect(() => {
    const section = sectionRef.current
    const pin = pinRef.current
    const panel = panelRef.current
    if (!section || !pin) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const mobile = window.matchMedia('(max-width: 768px)').matches
    const scrollVh = mobile ? dbtyConfig.bust.mobileScrollVh : dbtyConfig.bust.scrollVh

    if (reduced) {
      frameProgress.current.t = 1
      layoutProgress.current = {
        scale: dbtyConfig.bust.endScale,
        xPercent: dbtyConfig.bust.endXPercent,
        yPercent: dbtyConfig.bust.endYPercent,
      }
      jewelryOpacity.current.v = 1
      setConfigOpen(true)
      if (panel) gsap.set(panel, { autoAlpha: 1, y: 0 })
      paint()
      return
    }

    const ctx = gsap.context(() => {
      gsap.set(panel, { autoAlpha: 0, y: 24 })

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: () => `+=${Math.round(window.innerHeight * (scrollVh / 100))}`,
          pin: pin,
          scrub: 0.65,
          pinSpacing: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (self.progress > 0.88) setConfigOpen(true)
            else if (self.progress < 0.75) setConfigOpen(false)
          },
        },
      })

      tl.to(
        frameProgress.current,
        {
          t: 1,
          ease: 'power2.out',
          duration: 1,
          onUpdate: paint,
        },
        0,
      )
      tl.to(
        layoutProgress.current,
        {
          scale: dbtyConfig.bust.endScale,
          xPercent: dbtyConfig.bust.endXPercent,
          yPercent: dbtyConfig.bust.endYPercent,
          ease: 'power2.out',
          duration: 1,
          onUpdate: paint,
        },
        0,
      )
      tl.to(
        jewelryOpacity.current,
        {
          v: 1,
          ease: 'power1.inOut',
          duration: 0.22,
          onUpdate: paint,
        },
        0.78,
      )
      if (panel) {
        tl.to(
          panel,
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.22,
            ease: 'power2.out',
          },
          0.82,
        )
      }
    }, section)

    const ro = new ResizeObserver(() => {
      ScrollTrigger.refresh()
      paint()
    })
    if (stageRef.current) ro.observe(stageRef.current)

    paint()

    return () => {
      ctx.revert()
      ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  useEffect(() => {
    paint()
    // crossfade feel: briefly lower jewelry opacity then restore
    const o = jewelryOpacity.current
    if (o.v < 0.5) return
    const from = o.v
    gsap.fromTo(
      o,
      { v: Math.max(0.35, from * 0.55) },
      {
        v: 1,
        duration: dbtyConfig.crossfadeMs / 1000,
        ease: 'power1.out',
        onUpdate: paint,
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shapeId, carat, metalId, debug])

  const selection = formatSelection(shape, carat, metalId)
  const isDev = import.meta.env.DEV
  const inquireHref = `mailto:info@akgemsinc.com?subject=${encodeURIComponent(
    `Diamonds by the Yard inquiry — ${selection}`,
  )}`

  return (
    <section
      id="diamonds-by-the-yard"
      ref={sectionRef}
      className="relative bg-[var(--bg)]"
      aria-label="Diamonds by the Yard necklace configurator"
    >
      <div ref={pinRef} className="relative min-h-[100svh]">
        <div className="shell grid min-h-[100svh] items-center gap-8 py-10 lg:grid-cols-12 lg:gap-10 lg:py-14">
          <div
            ref={panelRef}
            className={`order-2 flex flex-col gap-8 lg:order-1 lg:col-span-5 ${
              configOpen ? '' : 'pointer-events-none'
            }`}
          >
            <div>
              <p className="type-small m-0 font-medium tracking-[0.08em] uppercase text-[var(--muted)]">
                Necklaces
              </p>
              <h2 className="type-head m-0 mt-3">Diamonds by the Yard</h2>
              <p className="type-body mt-4 m-0 max-w-md text-[var(--muted)]">
                Bezel stations on a fine cable chain — choose the center stone shape and carat.
              </p>
            </div>

            <fieldset className="m-0 border-0 p-0">
              <legend className="type-small mb-3 font-medium tracking-[0.08em] uppercase text-[var(--muted)]">
                Shape
              </legend>
              <div className="flex flex-wrap gap-2" role="listbox" aria-label="Center stone shape">
                {dbtyShapes.map((item) => {
                  const active = item.id === shape.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      aria-pressed={active}
                      onClick={() => setShapeId(item.id)}
                      className={`type-small min-h-11 border px-4 py-2.5 transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'border-[var(--line)] text-[var(--ink)] hover:border-[var(--muted)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <fieldset className="m-0 border-0 p-0">
              <legend className="type-small mb-3 font-medium tracking-[0.08em] uppercase text-[var(--muted)]">
                Center stone
              </legend>
              <div className="flex flex-wrap gap-2" role="listbox" aria-label="Center stone carat">
                {shape.carats.map((value) => {
                  const active = value === carat
                  return (
                    <button
                      key={value}
                      type="button"
                      role="option"
                      aria-selected={active}
                      aria-pressed={active}
                      onClick={() => setCarat(value)}
                      className={`type-small min-h-11 min-w-[3.5rem] border px-3 py-2.5 transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'border-[var(--line)] text-[var(--ink)] hover:border-[var(--muted)]'
                      }`}
                    >
                      {formatCarat(value)}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <fieldset className="m-0 border-0 p-0">
              <legend className="type-small mb-3 font-medium tracking-[0.08em] uppercase text-[var(--muted)]">
                Metal
              </legend>
              <div className="flex flex-wrap gap-2" role="listbox" aria-label="Metal">
                {dbtyConfig.metals.map((metal) => {
                  const active = metal.id === metalId
                  return (
                    <button
                      key={metal.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      aria-pressed={active}
                      disabled={!metal.available}
                      onClick={() => metal.available && setMetalId(metal.id)}
                      className={`type-small min-h-11 border px-4 py-2.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'border-[var(--line)] text-[var(--ink)] hover:border-[var(--muted)]'
                      }`}
                    >
                      {metal.label}
                      {!metal.available ? ' · soon' : ''}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <div className="border-t border-[var(--line)] pt-6">
              <p className="type-lead m-0 font-medium tracking-[-0.01em]">{selection}</p>
              <a className="btn mt-5" href={inquireHref}>
                Inquire about this necklace
              </a>
              {isDev ? (
                <label className="type-small mt-4 flex items-center gap-2 text-[var(--muted)]">
                  <input
                    type="checkbox"
                    checked={debug}
                    onChange={(e) => setDebug(e.target.checked)}
                  />
                  Debug anchors
                </label>
              ) : null}
            </div>
          </div>

          <div className="order-1 lg:order-2 lg:col-span-7">
            <div
              ref={stageRef}
              className="relative aspect-[3/4] w-full overflow-hidden bg-[var(--bg-deep)]"
            >
              <canvas
                ref={canvasRef}
                className="absolute inset-0 h-full w-full"
                role="img"
                aria-label={`Diamonds by the Yard necklace, ${selection}, on linen bust`}
              />
              {!ready ? (
                <p className="type-small absolute inset-0 flex items-center justify-center text-[var(--muted)]">
                  Loading bust…
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
