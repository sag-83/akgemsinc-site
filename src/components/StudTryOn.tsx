import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { asset } from '../lib/asset'
import { contact } from '../data/contact'
import {
  caratOptions,
  caratPerStud,
  earPxPerMm,
  faceUpMm,
  formatCarat,
  studShapes,
  studSprite,
  studSpriteSrc,
  studTryOnConfig,
  type CaratOption,
  type StudMetalId,
  type StudShapeId,
} from '../data/studTryOn'

const cfg = studTryOnConfig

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
      img.onerror = () => {
        imageCache.delete(src) // allow a retry on the next request
        reject(new Error(`Failed to load ${src}`))
      }
      img.src = src
    })
    imageCache.set(src, p)
  }
  return p
}

/** Fixed monochrome grain tile (seeded) — the stud never shimmers between repaints. */
let grainTile: HTMLCanvasElement | null = null
function grain(): HTMLCanvasElement {
  if (grainTile) return grainTile
  const c = document.createElement('canvas')
  c.width = 96
  c.height = 96
  const g = c.getContext('2d')
  if (g) {
    const img = g.createImageData(96, 96)
    let seed = 1337
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0
      const v = 128 + ((seed / 4294967296) - 0.5) * 255
      img.data[i] = v
      img.data[i + 1] = v
      img.data[i + 2] = v
      img.data[i + 3] = 255
    }
    g.putImageData(img, 0, 0)
  }
  grainTile = c
  return c
}

let filterSupport: boolean | null = null
function canvasFilterSupported(): boolean {
  if (filterSupport !== null) return filterSupport
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx || !('filter' in ctx)) return (filterSupport = false)
  ctx.filter = 'blur(1px)'
  return (filterSupport = ctx.filter === 'blur(1px)')
}

type Prepared = {
  /** stud with colour match + grain + softness, device px */
  stud: HTMLCanvasElement
  /** contact shadow + occlusion only (no stud), same frame as `stud` */
  shadow: HTMLCanvasElement
  /** post point inside both canvases, device px */
  postX: number
  postY: number
  pad: number
  /** device px per real mm for this stud */
  pxPerMm: number
}

/**
 * Build the stud layer at its final device size: tinted to the photo, grained, softened,
 * and its shadows baked into a separate canvas (shadowBlur — works in every browser).
 * No getImageData, no blend modes on the stud, interior stays fully opaque.
 */
function prepareStud(sprite: HTMLImageElement, meta: ReturnType<typeof studSprite>, scale: number, devicePxPerMm: number): Prepared {
  const w = Math.max(1, Math.round(meta.w * scale))
  const h = Math.max(1, Math.round(meta.h * scale))
  const pad = Math.ceil(devicePxPerMm * 1.6)
  const W = w + pad * 2
  const H = h + pad * 2

  // 1) stud, colour-matched on its own pixels only (source-atop keeps alpha untouched)
  const stud = document.createElement('canvas')
  stud.width = W
  stud.height = H
  const s = stud.getContext('2d')
  if (s) {
    s.imageSmoothingQuality = 'high'
    const blur = cfg.softness.blurPx * Math.min(window.devicePixelRatio || 1, 2) // css px → device px
    if (blur > 0 && canvasFilterSupported()) s.filter = `blur(${blur.toFixed(2)}px)`
    s.drawImage(sprite, pad, pad, w, h)
    s.filter = 'none'
    s.globalCompositeOperation = 'source-atop'
    const { warm, flatten } = cfg.colorMatch
    if (warm.amount > 0) {
      s.globalAlpha = warm.amount
      s.fillStyle = warm.color
      s.fillRect(0, 0, W, H)
    }
    if (flatten.amount > 0) {
      s.globalAlpha = flatten.amount
      s.fillStyle = flatten.color
      s.fillRect(0, 0, W, H)
    }
    if (cfg.softness.grain > 0) {
      const pat = s.createPattern(grain(), 'repeat')
      if (pat) {
        s.globalAlpha = cfg.softness.grain
        s.fillStyle = pat
        s.fillRect(0, 0, W, H)
      }
    }
    s.globalAlpha = 1
    s.globalCompositeOperation = 'source-over'
  }

  // 2) shadows only: draw the silhouette far off-canvas and keep just its shadow
  const shadow = document.createElement('canvas')
  shadow.width = W
  shadow.height = H
  const d = shadow.getContext('2d')
  if (d) {
    const FAR = W + H + 1000
    for (const sh of [cfg.contactShadow, cfg.ambientOcclusion]) {
      d.shadowColor = sh.color
      d.shadowBlur = sh.blurMm * devicePxPerMm
      d.shadowOffsetX = FAR + sh.offsetMm.x * devicePxPerMm
      d.shadowOffsetY = sh.offsetMm.y * devicePxPerMm
      d.drawImage(sprite, pad - FAR, pad, w, h)
    }
  }

  // post from the size actually drawn (w/h are rounded), so it lands exactly on the anchor
  return {
    stud,
    shadow,
    postX: pad + meta.post.x * (w / meta.w),
    postY: pad + meta.post.y * (h / meta.h),
    pad,
    pxPerMm: devicePxPerMm,
  }
}

export function StudTryOn() {
  const [shapeId, setShapeId] = useState<StudShapeId>('round')
  const [carat, setCarat] = useState<CaratOption>(2.5) // the photographed stud
  const [metal, setMetal] = useState<StudMetalId>('yg')
  const [debug, setDebug] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef({
    ear: null as HTMLImageElement | null,
    /** loaded sprite tagged with its source, so a shape's size is never applied to another shape's image */
    sprite: null as { src: string; img: HTMLImageElement } | null,
    prepared: null as { key: string; value: Prepared } | null,
    raf: 0,
  })

  const shape = useMemo(() => studShapes.find((item) => item.id === shapeId) ?? studShapes[0], [shapeId])

  const paint = useCallback(() => {
    const st = stateRef.current
    cancelAnimationFrame(st.raf)
    st.raf = requestAnimationFrame(() => {
      const canvas = canvasRef.current
      const wrap = wrapRef.current
      const ear = st.ear
      if (!canvas || !wrap || !ear) return
      const rect = wrap.getBoundingClientRect()
      if (rect.width < 2 || rect.height < 2) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const W = Math.round(rect.width * dpr)
      const H = Math.round(rect.height * dpr)
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W
        canvas.height = H
      }
      const ctx = canvas.getContext('2d', { alpha: false })
      if (!ctx) return
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.imageSmoothingQuality = 'high'

      // ear plate, 'cover'
      const k = Math.max(W / cfg.ear.width, H / cfg.ear.height) // device px per ear-photo px
      const ex = (W - cfg.ear.width * k) / 2
      const ey = (H - cfg.ear.height * k) / 2
      ctx.drawImage(ear, ex, ey, cfg.ear.width * k, cfg.ear.height * k)
      const ax = ex + cfg.ear.piercing.x * cfg.ear.width * k
      const ay = ey + cfg.ear.piercing.y * cfg.ear.height * k

      // Only build a stud from the sprite that belongs to this selection; until it has
      // loaded, keep showing the previous composite (no stretched/mismatched frame).
      const wanted = studSpriteSrc(shape.id, metal)
      if (st.sprite?.src === wanted) {
        const meta = studSprite(shape.id)
        const devicePxPerMm = earPxPerMm() * k
        // sprites are drawn at 1 ct per stone; scale by ∛(carat per stud) to the real mm size
        const scale = (devicePxPerMm * Math.cbrt(caratPerStud(carat))) / meta.pxPerMm
        const key = `${wanted}|${carat}|${scale.toFixed(4)}`
        if (st.prepared?.key !== key) st.prepared = { key, value: prepareStud(st.sprite.img, meta, scale, devicePxPerMm) }
      }
      if (st.prepared) {
        const p = st.prepared.value

        // post point on the piercing; then the lobe-plane rotation + foreshortening
        ctx.save()
        ctx.translate(ax, ay)
        ctx.rotate((cfg.perspective.rotateDeg * Math.PI) / 180)
        ctx.scale(cfg.perspective.scaleX, 1)
        ctx.translate(-p.postX, -p.postY)
        ctx.drawImage(p.shadow, 0, 0)
        ctx.drawImage(p.stud, 0, 0)
        if (debug) {
          const { length, width } = faceUpMm(shape, carat)
          const single = shape.id !== 'toi-et-moi' // two-stone piece: the post is between stones
          ctx.lineWidth = 1.5 * dpr
          ctx.strokeStyle = 'rgba(80,180,255,0.95)'
          ctx.strokeRect(p.pad, p.pad, p.stud.width - p.pad * 2, p.stud.height - p.pad * 2)
          if (single) {
            // real face-up stone size, centred on the post — should hug the rendered stone
            ctx.strokeStyle = 'rgba(0,220,120,0.95)'
            ctx.strokeRect(p.postX - (width * p.pxPerMm) / 2, p.postY - (length * p.pxPerMm) / 2, width * p.pxPerMm, length * p.pxPerMm)
          }
        }
        ctx.restore()
      }

      if (debug) {
        ctx.strokeStyle = 'rgba(255,40,40,0.95)'
        ctx.lineWidth = 1.5 * dpr
        ctx.beginPath()
        ctx.moveTo(ax - 12 * dpr, ay)
        ctx.lineTo(ax + 12 * dpr, ay)
        ctx.moveTo(ax, ay - 12 * dpr)
        ctx.lineTo(ax, ay + 12 * dpr)
        ctx.stroke()
      }
    })
  }, [shape, carat, metal, debug])

  // ear plate once
  useEffect(() => {
    let cancelled = false
    loadImage(cfg.ear.src)
      .then((img) => {
        if (cancelled) return
        stateRef.current.ear = img
        paint()
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [paint])

  // stud sprite for the selection (keeps the previous one on screen until the new one is ready)
  useEffect(() => {
    let cancelled = false
    const src = studSpriteSrc(shape.id, metal)
    loadImage(src)
      .then((img) => {
        if (cancelled) return
        stateRef.current.sprite = { src, img }
        paint()
      })
      .catch(() => {
        /* keep the previous stud on screen; the next selection retries */
      })
    return () => {
      cancelled = true
    }
  }, [shape, metal, paint])

  // warm the cache for every shape in the chosen metal
  useEffect(() => {
    for (const s of studShapes) void loadImage(studSpriteSrc(s.id, metal)).catch(() => {})
  }, [metal])

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const ro = new ResizeObserver(() => paint())
    ro.observe(wrap)
    // moving the window to a screen with a different pixel density doesn't resize the box
    let mq: MediaQueryList | null = null
    const onDpr = () => {
      paint()
      watchDpr()
    }
    const watchDpr = () => {
      mq?.removeEventListener('change', onDpr)
      mq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`)
      mq.addEventListener('change', onDpr)
    }
    watchDpr()
    paint()
    const st = stateRef.current
    return () => {
      ro.disconnect()
      mq?.removeEventListener('change', onDpr)
      cancelAnimationFrame(st.raf)
    }
  }, [paint])

  const metalLabel = cfg.metals.find((m) => m.id === metal)?.label ?? ''
  const tw = !cfg.caratMeansPerStud
  const selection = `${shape.label} · ${formatCarat(carat)}${tw ? ' TW' : ''} · ${metalLabel}`
  const { length, width } = faceUpMm(shape, carat)
  const sizeNote =
    shape.id === 'toi-et-moi'
      ? `${formatCarat(caratPerStud(carat))} per earring, split across a pear and an emerald`
      : `≈ ${length.toFixed(1)} × ${width.toFixed(1)} mm face-up${tw ? ' per stud' : ''}`

  return (
    <section id="stud-try-on" className="bg-[var(--bg-deep)] py-[clamp(4.5rem,9vw,7.5rem)]">
      <div className="shell">
        <div className="mb-10 max-w-2xl">
          <p className="type-small m-0 font-medium tracking-[0.08em] uppercase text-[var(--muted)]">Earrings</p>
          <h2 className="type-head m-0 mt-3">Stud placement</h2>
          <p className="type-body mt-4 m-0 text-[var(--muted)]">
            Choose a shape, carat and metal to see the stud on the ear at its true face-up size.
          </p>
        </div>

        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <div ref={wrapRef} className="relative aspect-[3/4] w-full overflow-hidden bg-[var(--bg)]">
              <canvas
                ref={canvasRef}
                className="absolute inset-0 block h-full w-full"
                role="img"
                aria-label={`${selection} stud on an earlobe, shown at true size`}
              />
            </div>
            <div className="mt-3 flex items-center justify-between gap-4">
              <p className="type-small m-0 text-[var(--muted)]">{sizeNote}</p>
              {import.meta.env.DEV ? (
                <label className="type-small flex items-center gap-2 text-[var(--muted)]">
                  <input type="checkbox" checked={debug} onChange={(e) => setDebug(e.target.checked)} />
                  Debug anchors
                </label>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-8 lg:col-span-5">
            <OptionGroup label="Shape" grid>
              {studShapes.map((item) => (
                <Chip key={item.id} active={item.id === shape.id} onClick={() => setShapeId(item.id)}>
                  {item.label}
                </Chip>
              ))}
            </OptionGroup>

            <OptionGroup label={tw ? 'Carat weight (total, pair)' : 'Carat weight (per stud)'}>
              {caratOptions.map((value) => (
                <Chip key={value} active={value === carat} onClick={() => setCarat(value)}>
                  {formatCarat(value)}
                </Chip>
              ))}
            </OptionGroup>

            <OptionGroup label="Metal">
              {cfg.metals.map((m) => (
                <Chip key={m.id} active={m.id === metal} onClick={() => setMetal(m.id)}>
                  {m.label}
                </Chip>
              ))}
            </OptionGroup>

            <div className="border-t border-[var(--line)] pt-6">
              <p className="type-lead m-0 font-medium tracking-[-0.01em]" aria-live="polite">
                {selection}
              </p>
              <a
                className="btn mt-5"
                href={`mailto:${contact.email}?subject=${encodeURIComponent(`Stud inquiry — ${selection}`)}`}
              >
                Inquire about this stud
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function OptionGroup({ label, grid, children }: { label: string; grid?: boolean; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="type-small m-0 mb-3 font-medium tracking-[0.08em] uppercase text-[var(--muted)]">{label}</p>
      <div className={grid ? 'grid grid-cols-2 gap-2 sm:grid-cols-3' : 'flex flex-wrap gap-2'}>{children}</div>
    </div>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      // `!` because index.css has an unlayered `button { border: 0; padding: 0; background: none }`
      // reset that otherwise beats Tailwind utilities.
      className={`type-small min-h-11 border! border-solid! px-3.5! py-2.5! text-left whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
        active
          ? 'border-[var(--accent)]! bg-[var(--accent)]! text-[var(--accent-ink)]!'
          : 'border-[var(--line)]! bg-transparent! text-[var(--ink)] hover:border-[var(--muted)]!'
      }`}
    >
      {children}
    </button>
  )
}
