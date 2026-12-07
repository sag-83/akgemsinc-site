import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { asset } from '../lib/asset'
import { contact } from '../data/contact'
import {
  centerSprite,
  dbtyConfig,
  dbtyShapes,
  formatCarat,
  formatSelection,
  frameSrc,
  fullPhotoKey,
  orientationLabels,
  stationSprite,
  type DbtyOrientation,
  type DbtyShapeId,
} from '../data/diamondsByTheYard'
import {
  buildJewelryLayer,
  computeView,
  drawDebug,
  drawGlint,
  drawLoupe,
  loupeFocus,
  type LoupeSpec,
  type Selection,
  type View,
} from '../lib/dbtyRender'

gsap.registerPlugin(ScrollTrigger)

const FW = dbtyConfig.frames.width
const FH = dbtyConfig.frames.height
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
/** Gentle start, long soft settle on the final frame. */
const easeTurn = (t: number) => {
  const s = t * t * (3 - 2 * t)
  return 1 - Math.pow(1 - s, 1.7)
}

/** Decode up front so the first draw of a frame never stalls the scroll. */
async function loadFrame(path: string): Promise<CanvasImageSource> {
  const img = await loadImage(path)
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(img)
    } catch {
      /* fall back to the element */
    }
  }
  return img
}

const imageCache = new Map<string, Promise<HTMLImageElement>>()
function loadImage(path: string): Promise<HTMLImageElement> {
  const src = asset(path)
  let p = imageCache.get(src)
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => {
        img.decode().then(
          () => resolve(img),
          () => resolve(img),
        )
      }
      img.onerror = () => reject(new Error(`Failed to load ${src}`))
      img.src = src
    })
    imageCache.set(src, p)
  }
  return p
}

function centerSrc(sel: Selection) {
  return centerSprite(sel.shape, sel.orientation).src
}

type Phase = { turn: number; jewel: number; panel: number; drop: number }

/** ease-out with a whisper of overshoot — the necklace settles onto the chest */
const easeSettle = (t: number) => {
  const c1 = 1.25
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

/** Scroll progress (0–1) → turn, necklace and panel state. The framing never changes. */
function phaseAt(p: number): Phase {
  const { turnEnd, settleEnd } = dbtyConfig.scroll
  const turn = easeTurn(clamp01(p / turnEnd))
  const settle = clamp01((p - turnEnd) / (settleEnd - turnEnd))
  return {
    turn,
    jewel: easeInOutCubic(clamp01(settle / 0.6)),
    drop: easeSettle(clamp01(settle / 0.8)),
    panel: clamp01((settle - 0.2) / 0.8),
  }
}

/** Dev-only URL flags: ?dbty=final (skip to the configurator) and ?dbty=debug (anchors). */
function devFlag(name: string) {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).getAll('dbty').includes(name)
}

export function DiamondsByTheYard() {
  const trackRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const controlsRef = useRef<HTMLDivElement>(null)
  const coordRef = useRef<HTMLSpanElement>(null)
  const progressRef = useRef<HTMLSpanElement>(null)
  const lockRef = useRef<HTMLDivElement>(null)

  const [env] = useState(() => {
    const w = typeof window !== 'undefined' ? window : null
    const reduced =
      !!w?.matchMedia('(prefers-reduced-motion: reduce)').matches || devFlag('final') || devFlag('debug')
    const mobile = !!w?.matchMedia('(max-width: 767px)').matches
    return { reduced, mobile }
  })

  const [shapeId, setShapeId] = useState<DbtyShapeId>('round')
  const [orientation, setOrientation] = useState<DbtyOrientation>('ns')
  const [carat, setCarat] = useState(3)
  const [debug, setDebug] = useState(() => devFlag('debug'))
  const [controlsLive, setControlsLive] = useState(env.reduced)
  const [ready, setReady] = useState(false)
  const [zoomed, setZoomed] = useState(false)

  const shape = useMemo(() => dbtyShapes.find((s) => s.id === shapeId) ?? dbtyShapes[0], [shapeId])
  const sel: Selection = useMemo(
    () => ({
      shape: shapeId,
      orientation: shape.orientations.includes(orientation) ? orientation : shape.defaultOrientation,
      carat,
    }),
    [shapeId, shape, orientation, carat],
  )

  // render state lives in refs so scroll-driven painting never re-renders React
  const r = useRef({
    frames: [] as (CanvasImageSource | null)[],
    phase: phaseAt(env.reduced ? 1 : 0),
    /** last painted state — skip redraws when the scroll hasn't moved anything */
    painted: '',
    /** mobile tap-zoom progress (0–1) and the stage height left visible above the sheet */
    zoom: { t: 0 },
    /** the lock-in beat: one glint across the center stone + a tiny settle of the stage */
    glint: { t: 0, armed: true },
    bump: { t: 0 },
    /** loupes animate in after the lock (0–1) */
    loupe: { t: 0 },
    /** each crop keeps the focus it was rendered for, so a lens never shows a stale stone off-centre */
    loupeCrops: [] as { canvas: HTMLCanvasElement; focus: ReturnType<typeof loupeFocus> }[],
    /** scratch canvas: neighbouring frames are crossfaded here before going on the stage */
    blend: null as HTMLCanvasElement | null,
    view: null as View | null,
    jewelCur: null as HTMLCanvasElement | null,
    jewelPrev: null as HTMLCanvasElement | null,
    fade: 1,
    sel,
    debug,
  })
  useEffect(() => {
    r.current.sel = sel
    r.current.debug = debug
  }, [sel, debug])

  /* ---------------------------------------------------------------- paint */
  const paint = useCallback((force = false) => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const st = r.current
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (w < 2 || h < 2) return
    const ph = st.phase
    const key = `${ph.turn.toFixed(4)}|${ph.jewel.toFixed(3)}|${ph.drop.toFixed(4)}|${st.glint.t.toFixed(3)}|${st.bump.t.toFixed(3)}|${st.loupe.t.toFixed(3)}|${st.fade.toFixed(3)}|${st.zoom.t.toFixed(4)}|${canvas.width}x${canvas.height}|${st.debug}`
    if (!force && key === st.painted) return
    st.painted = key
    const dpr = canvas.width / w
    const box = env.mobile ? dbtyConfig.framing.mobile : dbtyConfig.framing.desktop
    const view = computeView(w, h, box, { t: st.zoom.t })
    st.view = view
    // lock-in: the stage gives a barely-there settle around the center stone
    let { k, tx, ty } = view
    if (st.bump.t > 0 && st.bump.t < 1) {
      const s = 1 + 0.012 * Math.sin(Math.PI * st.bump.t) * (1 - st.bump.t)
      const hp = dbtyConfig.necklace.hangPoint
      const cx = tx + hp.x * k
      const cy = ty + hp.y * k
      k *= s
      tx = cx - hp.x * k
      ty = cy - hp.y * k
    }

    // The frames are transparent around the bust: the page colour shows through, so the
    // stage can never show a box (mobile Safari decodes photos a few levels off the CSS bg).
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    const toStage = () => ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty)

    // bust frame — crossfade neighbours so the 40-frame turn scrubs smoothly. With alpha,
    // "B over A" isn't a crossfade, so mix them additively on a scratch canvas first.
    const n = dbtyConfig.frames.count
    const f = ph.turn * (n - 1)
    const base = Math.floor(f)
    let i0 = base
    while (i0 > 0 && !st.frames[i0]) i0 -= 1
    const a = st.frames[i0]
    const frac = f - base
    const b = st.frames[base + 1]
    if (a && b && frac > 0.01 && i0 === base) {
      let bc = st.blend
      if (!bc) bc = st.blend = document.createElement('canvas')
      if (bc.width !== canvas.width || bc.height !== canvas.height) {
        bc.width = canvas.width
        bc.height = canvas.height
      }
      const g = bc.getContext('2d')
      if (g) {
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.globalCompositeOperation = 'source-over'
        g.globalAlpha = 1
        g.clearRect(0, 0, bc.width, bc.height)
        g.imageSmoothingQuality = 'high'
        g.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty)
        g.globalAlpha = 1 - frac
        g.drawImage(a, 0, 0, FW, FH)
        g.globalCompositeOperation = 'lighter'
        g.globalAlpha = frac
        g.drawImage(b, 0, 0, FW, FH)
        ctx.drawImage(bc, 0, 0)
      }
    } else if (a) {
      toStage()
      ctx.drawImage(a, 0, 0, FW, FH)
    }
    toStage()

    // necklace — only on the final frame; fades in, then sits fully opaque
    if (ph.jewel > 0.001 && st.jewelCur) {
      // settles onto the chest from a few px above (frame px)
      const dy = (1 - ph.drop) * -dbtyConfig.scroll.settleDropPx
      ctx.globalAlpha = ph.jewel
      ctx.drawImage(st.jewelCur, 0, dy, FW, FH)
      if (st.jewelPrev && st.fade < 1) {
        ctx.globalAlpha = ph.jewel * (1 - st.fade)
        ctx.drawImage(st.jewelPrev, 0, dy, FW, FH)
      }
      ctx.globalAlpha = 1
      if (st.glint.t > 0 && st.glint.t < 1) drawGlint(ctx, st.sel, st.glint.t)
    }

    // loupes: magnified center stone and one station (hidden while tap-zoomed). They fade
    // with the necklace, so scrolling back up dissolves them instead of cutting them off.
    const lt = st.loupe.t * (1 - st.zoom.t) * clamp01((ph.jewel - 0.55) / 0.45)
    if (lt > 0.001 && st.loupeCrops.length) {
      const specs = (env.mobile ? dbtyConfig.loupes.mobile : dbtyConfig.loupes.desktop) as LoupeSpec[]
      specs.forEach((spec, i) => {
        const crop = st.loupeCrops[i]
        if (!crop) return
        const stagger = Math.min(1, Math.max(0, lt * 1.35 - i * 0.35))
        drawLoupe(ctx, spec, crop.focus, crop.canvas, st.frames[n - 1], stagger, k)
      })
    }
    if (st.debug && ph.jewel > 0.5) drawDebug(ctx, st.sel)
  }, [env.mobile])

  /* ------------------------------------------------------- canvas sizing */
  useEffect(() => {
    const stage = stageRef.current
    const canvas = canvasRef.current
    if (!stage || !canvas) return
    const resize = () => {
      const rect = stage.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.round(rect.width * dpr))
      canvas.height = Math.max(1, Math.round(rect.height * dpr))
      paint(true)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(stage)
    resize()
    return () => ro.disconnect()
  }, [paint])

  /* ------------------------------------------------------- frame preload */
  useEffect(() => {
    let cancelled = false
    const n = dbtyConfig.frames.count
    const st = r.current
    st.frames = Array.from({ length: n }, () => null)
    const load = async (i: number) => {
      try {
        const img = await loadFrame(frameSrc(i, env.mobile))
        if (cancelled) return
        st.frames[i] = img
        paint(true)
      } catch {
        /* missing frame: paint falls back to the previous loaded one */
      }
    }
    void (async () => {
      // first visible frame immediately, the final frame next, then the rest progressively
      await load(env.reduced ? n - 1 : 0)
      if (cancelled) return
      setReady(true)
      await load(env.reduced ? 0 : n - 1)
      const rest = Array.from({ length: n }, (_, i) => i).filter((i) => i !== 0 && i !== n - 1)
      for (let k = 0; k < rest.length; k += 4) {
        if (cancelled) return
        await Promise.all(rest.slice(k, k + 4).map(load))
      }
      // then every center variant so option switches are instant
      if (cancelled) return
      for (const s of dbtyShapes) {
        for (const o of s.orientations) {
          void loadImage(centerSrc({ shape: s.id, orientation: o, carat: 3 })).catch(
            () => {},
          )
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [env, paint])

  /* --------------------------------------------- jewelry layer + crossfade */
  useEffect(() => {
    let cancelled = false
    let raf = 0
    const st = r.current
    void (async () => {
      const key = fullPhotoKey(sel.shape, sel.orientation, sel.carat)
      const photo = dbtyConfig.fullPhotos[key]
      let layer: HTMLCanvasElement
      if (photo) {
        // a real photograph of this exact piece on the bust replaces the composite
        const img = await loadImage(photo)
        layer = document.createElement('canvas')
        layer.width = img.naturalWidth
        layer.height = img.naturalHeight
        layer.getContext('2d')?.drawImage(img, 0, 0)
      } else {
        const [center, station] = await Promise.all([
          loadImage(centerSrc(sel)).catch(() => null),
          loadImage(stationSprite().src).catch(() => null),
        ])
        const scale = env.mobile ? dbtyConfig.render.layerScale.mobile : dbtyConfig.render.layerScale.desktop
        layer = buildJewelryLayer(sel, { center, station }, scale)
      }
      if (cancelled) return
      // sharp crops for the loupes (same composite, rendered at a much higher scale)
      let crops: typeof st.loupeCrops = []
      if (!photo) {
        const [center, station] = await Promise.all([
          loadImage(centerSrc(sel)).catch(() => null),
          loadImage(stationSprite().src).catch(() => null),
        ])
        if (cancelled) return
        const specs = (env.mobile ? dbtyConfig.loupes.mobile : dbtyConfig.loupes.desktop) as LoupeSpec[]
        crops = specs.map((spec) => {
          const focus = loupeFocus(sel, spec)
          return { canvas: buildJewelryLayer(sel, { center, station }, dbtyConfig.loupes.cropScale, focus.region), focus }
        })
      }
      // swap the loupe crops together with the stage layer
      st.loupeCrops = crops
      const hadLayer = !!st.jewelCur
      st.jewelPrev = st.jewelCur
      st.jewelCur = layer
      if (!hadLayer || st.phase.jewel < 0.01) {
        st.fade = 1
        paint(true)
        return
      }
      const t0 = performance.now()
      const dur = dbtyConfig.render.crossfadeMs
      const tick = (now: number) => {
        st.fade = clamp01((now - t0) / dur)
        paint()
        if (st.fade < 1) raf = requestAnimationFrame(tick)
      }
      st.fade = 0
      raf = requestAnimationFrame(tick)
    })()
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
    }
  }, [sel, env.mobile, paint])

  useEffect(() => {
    paint(true)
  }, [debug, paint])

  /* ------------------------------------------------ mobile tap-to-zoom */
  useEffect(() => {
    const st = r.current
    const tween = gsap.to(st.zoom, {
      t: zoomed && controlsLive ? 1 : 0,
      duration: dbtyConfig.tapZoom.durationMs / 1000,
      ease: 'power3.inOut',
      onUpdate: () => paint(),
    })
    return () => {
      tween.kill()
    }
  }, [zoomed, controlsLive, paint])


  /* ------------------------------------------------------- scroll timeline */
  useEffect(() => {
    const track = trackRef.current
    const controls = controlsRef.current
    if (!track) return
    const st = r.current

    // controls cascade in group by group as the necklace settles
    const applyPanel = (v: number) => {
      if (!controls) return
      controls.style.opacity = v > 0 ? '1' : '0'
      const kids = Array.from(controls.children) as HTMLElement[]
      kids.forEach((el, i) => {
        const t = easeInOutCubic(clamp01(v * 1.5 - i * 0.12))
        el.style.opacity = String(t)
        el.style.transform = `translate3d(0, ${(1 - t) * 14}px, 0)`
      })
    }

    if (env.reduced) {
      st.phase = phaseAt(1)
      st.loupe.t = 1
      applyPanel(1)
      paint(true)
      if (devFlag('final') || devFlag('debug')) {
        requestAnimationFrame(() => track.scrollIntoView({ block: 'start' }))
      }
      return
    }

    const proxy = { p: 0 }
    let live = false
    const update = () => {
      st.phase = phaseAt(proxy.p)
      applyPanel(st.phase.panel)
      const nextLive = st.phase.panel > 0.6
      if (nextLive !== live) {
        live = nextLive
        setControlsLive(nextLive)
        // scrolling back up (controls hide) always returns to the whole bust
        if (!nextLive) setZoomed(false)
      }
      // progress hairline under the stage: fills with the turn, then marks the lock
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${Math.min(1, proxy.p / dbtyConfig.scroll.settleEnd).toFixed(4)})`
      }
      // The lock-in beat — the "you're done, now customise" moment: the necklace lands, the
      // stage gives a tiny settle, one glint sweeps the center stone, a haptic tick on phones
      // that support it, the hairline flashes, then the loupes draw out.
      if (st.phase.jewel < 0.3) {
        if (!st.glint.armed) {
          st.glint.armed = true
          // stop any lock-in tween still running (the loupe one is delayed) before fading out
          gsap.killTweensOf([st.loupe, st.glint, st.bump])
          st.glint.t = 0
          st.bump.t = 0
          gsap.to(st.loupe, { t: 0, duration: 0.35, ease: 'power2.out', onUpdate: () => paint() })
          lockRef.current?.removeAttribute('data-locked')
        }
      }
      if (st.glint.armed && st.phase.drop > 0.995 && st.phase.jewel > 0.99) {
        st.glint.armed = false
        gsap.killTweensOf([st.loupe, st.glint, st.bump])
        gsap.fromTo(st.glint, { t: 0.001 }, { t: 1, duration: 1.1, ease: 'power1.inOut', onUpdate: () => paint() })
        gsap.fromTo(st.bump, { t: 0.001 }, { t: 1, duration: 0.7, ease: 'power2.out', onUpdate: () => paint() })
        gsap.fromTo(st.loupe, { t: 0 }, { t: 1, duration: 1.2, delay: 0.35, ease: 'power2.out', onUpdate: () => paint() })
        lockRef.current?.setAttribute('data-locked', '')
        try {
          navigator.vibrate?.(12)
        } catch {
          /* not allowed without a gesture on some browsers */
        }
      }
      paint()
    }
    const tween = gsap.to(proxy, {
      p: 1,
      ease: 'none',
      onUpdate: update,
      scrollTrigger: {
        trigger: track,
        start: 'top top',
        end: 'bottom bottom',
        scrub: dbtyConfig.scroll.scrub,
        invalidateOnRefresh: true,
        // Lock-in: pausing mid-turn while scrolling DOWN glides on to the finished pose.
        // Scrolling UP never snaps — the necklace fades and the bust turns back exactly as
        // far as you scroll, so the whole sequence plays in reverse.
        snap: {
          // `v` is ScrollTrigger's inertia-projected end, not where you are: returning it would
          // still glide the page on its own. "No snap" = return the current progress.
          snapTo: (_v: number, self?: { direction: number; progress: number }) => {
            const cur = self?.progress ?? _v
            if (!self || self.direction < 0) return cur
            return cur > 0.03 && cur < dbtyConfig.scroll.lockAt ? dbtyConfig.scroll.lockAt : cur
          },
          delay: 0.18,
          duration: { min: 0.4, max: 1.0 },
          ease: 'power2.inOut',
        },
      },
    })
    update()
    return () => {
      tween.scrollTrigger?.kill()
      tween.kill()
    }
  }, [env, paint])

  /* ------------------------------------------------------------ handlers */
  const chooseShape = (id: DbtyShapeId) => {
    const next = dbtyShapes.find((s) => s.id === id)
    if (!next) return
    setShapeId(id)
    setOrientation(next.defaultOrientation)
    if (!next.carats.includes(carat)) setCarat(next.carats[Math.floor(next.carats.length / 2)])
  }

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!debug || !coordRef.current || !r.current.view) return
    const rect = e.currentTarget.getBoundingClientRect()
    const v = r.current.view
    const x = (e.clientX - rect.left - v.tx) / v.k
    const y = (e.clientY - rect.top - v.ty) / v.k
    coordRef.current.textContent = `frame px ${x.toFixed(0)}, ${y.toFixed(0)}`
  }

  const hasOrientation = shape.orientations.length > 1
  const selection = formatSelection(shape, sel.orientation, carat)
  const metal = dbtyConfig.metal
  const inquireHref = `mailto:${contact.email}?subject=${encodeURIComponent(
    `Diamonds by the Yard inquiry — ${selection}`,
  )}&body=${encodeURIComponent(
    [
      'Hello AK Gems,',
      '',
      "I'd like to inquire about this Diamonds by the Yard necklace:",
      `• Center stone: ${shape.label}${hasOrientation ? `, ${orientationLabels[sel.orientation]}` : ''}, ${formatCarat(carat)} IGI-certified lab-grown diamond`,
      `• Metal: ${metal.label} chain and bezels`,
      '',
      'Thank you,',
    ].join('\n'),
  )}`
  const altText = `Diamonds by the Yard necklace in ${metal.label} on a linen bust: ${shape.label.toLowerCase()} ${formatCarat(carat)} lab-grown diamond center${hasOrientation ? ` set ${orientationLabels[sel.orientation].toLowerCase()}` : ''}, with six bezel-set diamond stations.`

  const scrollVh = env.mobile ? dbtyConfig.scroll.mobileVh : dbtyConfig.scroll.desktopVh
  const copy = dbtyConfig.copy

  const header = (
    <div>
      <p className="type-small m-0 font-medium tracking-[0.08em] uppercase text-[var(--muted)]">{copy.eyebrow}</p>
      <h2 className="type-head m-0 mt-2">{copy.title}</h2>
      <p className="type-body m-0 mt-3 max-w-md text-[var(--muted)]">{copy.intro}</p>
      <dl className="m-0 mt-4 grid max-w-md grid-cols-[auto_1fr] gap-x-5 gap-y-1">
        {copy.specs.map((s) => (
          <div key={s.label} className="contents">
            <dt className="type-small text-[var(--muted)]">{s.label}</dt>
            <dd className="type-small m-0 text-[var(--ink)]">{s.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )

  return (
    <section
      id="diamonds-by-the-yard"
      className="relative bg-[var(--bg)]"
      aria-label="Diamonds by the Yard necklace configurator"
    >
      {/* mobile: header scrolls in above the pinned stage */}
      <div className="shell pt-16 pb-6 md:hidden">{header}</div>

      <div ref={trackRef} style={{ height: env.reduced ? undefined : `calc(100svh + ${scrollVh}vh)` }}>
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <div className="grid h-full grid-rows-[minmax(0,1fr)_auto] md:mx-auto md:w-[min(100%_-_(var(--page)*2),var(--max))] md:grid-cols-12 md:grid-rows-1 md:items-center md:gap-10 md:py-8">
            {/* mobile: controls are a bottom sheet over the stage; desktop: left column */}
            <div
              className="order-2 flex flex-col gap-6 md:order-1 md:col-span-5 md:max-h-full md:min-h-0">
              <div className="hidden md:block">{header}</div>

              <div
                ref={controlsRef}
                inert={!controlsLive}
                aria-hidden={!controlsLive}
                className="flex flex-col gap-2.5 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:gap-4 md:p-0"
                style={{ opacity: env.reduced ? 1 : 0 }}
              >
                <OptionGroup label="Shape">
                  {dbtyShapes.map((s) => (
                    <Chip key={s.id} active={s.id === shapeId} onClick={() => chooseShape(s.id)}>
                      {s.label}
                    </Chip>
                  ))}
                </OptionGroup>

                <OptionGroup label="Orientation" className={hasOrientation ? '' : 'hidden md:block'}>
                  {hasOrientation ? (
                    shape.orientations.map((o) => (
                      <Chip key={o} active={o === sel.orientation} onClick={() => setOrientation(o)}>
                        {orientationLabels[o]}
                      </Chip>
                    ))
                  ) : (
                    <span className="type-small flex min-h-10 items-center text-[var(--muted)]">
                      Round centers have no orientation
                    </span>
                  )}
                </OptionGroup>

                <OptionGroup label="Center stone">
                  {shape.carats.map((c) => (
                    <Chip key={c} active={c === carat} onClick={() => setCarat(c)}>
                      {formatCarat(c)}
                    </Chip>
                  ))}
                </OptionGroup>

                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[var(--line)] pt-3 md:block md:pt-4">
                  <p className="type-lead m-0 font-medium tracking-[-0.01em]" aria-live="polite">
                    {selection}
                  </p>
                  <p className="type-small m-0 mt-1 hidden text-[var(--muted)] md:block">
                    IGI-certified lab-grown center · {metal.label} chain
                  </p>
                  <a className="btn md:mt-4" href={inquireHref}>
                    Inquire about this necklace
                  </a>
                  {import.meta.env.DEV ? (
                    <label className="type-small mt-3 hidden items-center md:flex gap-2 text-[var(--muted)]">
                      <input type="checkbox" checked={debug} onChange={(e) => setDebug(e.target.checked)} />
                      Debug anchors <span ref={coordRef} className="font-mono" />
                    </label>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="order-1 flex h-full min-h-0 items-center justify-center md:order-2 md:col-span-7">
              <div
                ref={stageRef}
                className="relative h-full w-full overflow-hidden md:aspect-[3/4] md:max-h-full md:w-auto md:max-w-full"
              >
                <canvas
                  ref={canvasRef}
                  onPointerMove={onPointerMove}
                  onClick={() => {
                    if (env.mobile && controlsLive) setZoomed((z) => !z)
                  }}
                  className="absolute inset-0 block h-full w-full"
                  style={
                    env.mobile
                      ? {
                          // the bust continues below the short mobile stage: fade it out
                          maskImage: 'linear-gradient(to bottom, #000 84%, transparent 100%)',
                          WebkitMaskImage: 'linear-gradient(to bottom, #000 84%, transparent 100%)',
                        }
                      : undefined
                  }
                  role="img"
                  aria-label={altText}
                />
                {env.reduced ? null : (
                  <div
                    ref={lockRef}
                    aria-hidden="true"
                    className="dbty-lock pointer-events-none absolute bottom-2 left-1/2 h-px w-20 -translate-x-1/2 overflow-hidden bg-[var(--line)] md:bottom-3 md:w-28"
                  >
                    <span ref={progressRef} className="block h-full w-full origin-left bg-[var(--ink)]" style={{ transform: 'scaleX(0)' }} />
                  </div>
                )}
                {env.mobile ? (
                  <button
                    type="button"
                    aria-pressed={zoomed}
                    onClick={() => setZoomed((z) => !z)}
                    tabIndex={controlsLive ? 0 : -1}
                    className={`type-small absolute top-3 right-3 z-10 inline-flex! items-center gap-1.5 rounded-full! bg-[color-mix(in_srgb,var(--bg)_88%,transparent)]! px-3.5! py-2! text-[var(--ink)] shadow-[0_2px_10px_rgba(60,45,30,0.12)] backdrop-blur transition-opacity duration-300 ${
                      controlsLive ? 'opacity-100' : 'pointer-events-none opacity-0'
                    }`}
                  >
                    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                      <circle cx="11" cy="11" r="7" />
                      <path d="M20 20l-3.5-3.5" />
                      {zoomed ? null : <path d="M11 8v6" />}
                      <path d="M8 11h6" />
                    </svg>
                    {zoomed ? 'Tap to zoom out' : 'Tap to zoom'}
                  </button>
                ) : null}
                {!ready ? (
                  <p className="type-small absolute inset-0 m-0 flex items-center justify-center text-[var(--muted)]">
                    Loading…
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function OptionGroup({
  label,
  className = '',
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <div role="group" aria-label={label} className={className}>
      <p className="type-small m-0 mb-1 font-medium md:mb-1.5 tracking-[0.08em] uppercase text-[var(--muted)]">
        {label}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {children}
      </div>
    </div>
  )
}

function Chip({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      // `!` because index.css has an unlayered `button { border: 0; padding: 0; background: none }`
      // reset that otherwise beats Tailwind utilities.
      className={`type-small min-h-9 shrink-0 border! border-solid! px-3! py-1.5! whitespace-nowrap md:min-h-10 md:px-3.5! md:py-2! transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? 'border-[var(--accent)]! bg-[var(--accent)]! text-[var(--accent-ink)]!'
          : 'border-[var(--line)]! bg-transparent! text-[var(--ink)] hover:border-[var(--muted)]!'
      }`}
    >
      {children}
    </button>
  )
}
