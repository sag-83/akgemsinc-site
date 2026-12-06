import { useEffect, useMemo, useRef, useState } from 'react'
import { asset } from '../lib/asset'
import {
  caratOptions,
  formatCarat,
  studDisplayWidthPx,
  studShapes,
  studTryOnConfig,
  type CaratOption,
  type StudShape,
  type StudShapeId,
} from '../data/studTryOn'

function withAlpha(rgba: string, alpha: number): string {
  if (rgba.startsWith('rgba')) {
    return rgba.replace(/,\s*[\d.]+\)$/, `, ${alpha})`)
  }
  return rgba
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load ${src}`))
    img.src = src
  })
}

function applyColorMatch(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cfg: typeof studTryOnConfig.colorMatch,
) {
  const image = ctx.getImageData(0, 0, width, height)
  const data = image.data
  const contrast = cfg.contrast
  const brightness = cfg.brightness
  const warmth = cfg.warmth
  const saturate = cfg.saturate
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 8) continue
    let r = data[i] / 255
    let g = data[i + 1] / 255
    let b = data[i + 2] / 255
    r = (r - 0.5) * contrast + 0.5
    g = (g - 0.5) * contrast + 0.5
    b = (b - 0.5) * contrast + 0.5
    r *= brightness
    g *= brightness
    b *= brightness
    const gray = 0.299 * r + 0.587 * g + 0.114 * b
    r = gray + (r - gray) * saturate
    g = gray + (g - gray) * saturate
    b = gray + (b - gray) * saturate
    r += warmth * 0.55
    g += warmth * 0.22
    b -= warmth * 0.12
    data[i] = Math.max(0, Math.min(255, r * 255))
    data[i + 1] = Math.max(0, Math.min(255, g * 255))
    data[i + 2] = Math.max(0, Math.min(255, b * 255))
  }
  ctx.putImageData(image, 0, 0)
}

function addGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opacity: number,
) {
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

function drawStudComposite(
  ctx: CanvasRenderingContext2D,
  ear: HTMLImageElement,
  stud: HTMLImageElement,
  shape: StudShape,
  carat: CaratOption,
  cssWidth: number,
  cssHeight: number,
  debug: boolean,
) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = Math.round(cssWidth * dpr)
  const h = Math.round(cssHeight * dpr)
  ctx.canvas.width = w
  ctx.canvas.height = h
  ctx.canvas.style.width = `${cssWidth}px`
  ctx.canvas.style.height = `${cssHeight}px`
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, w, h)

  // Ear plate (cover, matching previous aspect-[3/4] object-cover behavior)
  const earAR = ear.naturalWidth / ear.naturalHeight
  const boxAR = w / h
  let ew = w
  let eh = h
  let ex = 0
  let ey = 0
  if (earAR > boxAR) {
    eh = h
    ew = h * earAR
    ex = (w - ew) / 2
  } else {
    ew = w
    eh = w / earAR
    ey = (h - eh) / 2
  }
  ctx.drawImage(ear, ex, ey, ew, eh)

  const cfg = studTryOnConfig
  const anchorX = ex + ew * cfg.piercing.x
  const anchorY = ey + eh * cfg.piercing.y

  const studCssW = studDisplayWidthPx(shape, carat, cssWidth)
  const studW = studCssW * dpr
  const studH = studW * (stud.naturalHeight / stud.naturalWidth)

  const postX = shape.post.x * studW
  const postY = shape.post.y * studH

  // Offscreen stud with photographic treatment
  const pad = Math.ceil(16 * dpr)
  const off = document.createElement('canvas')
  off.width = Math.ceil(studW) + pad * 2
  off.height = Math.ceil(studH) + pad * 2
  const octx = off.getContext('2d')
  if (!octx) return

  octx.clearRect(0, 0, off.width, off.height)

  // Ambient occlusion disc under setting
  const ao = cfg.ambientOcclusion
  octx.save()
  octx.translate(pad + postX, pad + postY)
  const aoGrad = octx.createRadialGradient(
    0,
    0,
    studW * 0.1,
    0,
    0,
    studW * 0.4 + ao.spreadPx * dpr,
  )
  aoGrad.addColorStop(0, withAlpha(ao.color, ao.opacity))
  aoGrad.addColorStop(1, withAlpha(ao.color, 0))
  octx.fillStyle = aoGrad
  octx.beginPath()
  octx.ellipse(0, studH * 0.06, studW * 0.4, studH * 0.26, 0, 0, Math.PI * 2)
  octx.fill()
  octx.restore()

  // Contact shadow from stud alpha silhouette (light from upper-left)
  const sh = cfg.contactShadow
  const sil = document.createElement('canvas')
  sil.width = off.width
  sil.height = off.height
  const sctx = sil.getContext('2d')
  if (sctx) {
    sctx.drawImage(stud, pad, pad, studW, studH)
    sctx.globalCompositeOperation = 'source-in'
    sctx.fillStyle = withAlpha(sh.color, 1)
    sctx.fillRect(0, 0, sil.width, sil.height)
    octx.save()
    octx.globalAlpha = sh.opacity
    octx.filter = `blur(${sh.blurPx * dpr}px)`
    octx.drawImage(sil, sh.offsetXPx * dpr, sh.offsetYPx * dpr)
    octx.restore()
  }

  // Opaque silhouette underlay so no ear skin can read through the stone
  const under = document.createElement('canvas')
  under.width = off.width
  under.height = off.height
  const uctx = under.getContext('2d')
  if (uctx) {
    uctx.drawImage(stud, pad, pad, studW, studH)
    uctx.globalCompositeOperation = 'source-in'
    uctx.fillStyle = 'rgb(176, 178, 182)'
    uctx.fillRect(0, 0, under.width, under.height)
    octx.drawImage(under, 0, 0)
  }

  // Soft stud draw on top of underlay
  octx.save()
  if (cfg.softness.blurPx > 0) {
    octx.filter = `blur(${cfg.softness.blurPx * dpr}px)`
  }
  octx.drawImage(stud, pad, pad, studW, studH)
  octx.restore()

  applyColorMatch(octx, off.width, off.height, cfg.colorMatch)
  addGrain(octx, off.width, off.height, cfg.softness.grainOpacity)

  // Place so post sits on piercing; apply lobe-plane perspective
  ctx.save()
  ctx.translate(anchorX, anchorY)
  const { rotateDeg, skewXDeg, skewYDeg } = cfg.perspective
  ctx.rotate((rotateDeg * Math.PI) / 180)
  ctx.transform(
    1,
    Math.tan((skewYDeg * Math.PI) / 180),
    Math.tan((skewXDeg * Math.PI) / 180),
    1,
    0,
    0,
  )
  ctx.translate(-postX - pad, -postY - pad)
  ctx.drawImage(off, 0, 0)
  ctx.restore()

  if (debug || cfg.debug) {
    ctx.save()
    ctx.strokeStyle = 'rgba(255,40,40,0.95)'
    ctx.fillStyle = 'rgba(255,40,40,0.95)'
    ctx.lineWidth = 2 * dpr
    ctx.beginPath()
    ctx.arc(anchorX, anchorY, 6 * dpr, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(anchorX - 14 * dpr, anchorY)
    ctx.lineTo(anchorX + 14 * dpr, anchorY)
    ctx.moveTo(anchorX, anchorY - 14 * dpr)
    ctx.lineTo(anchorX, anchorY + 14 * dpr)
    ctx.stroke()

    // Stud bbox in unskewed approx
    const left = anchorX - postX
    const top = anchorY - postY
    ctx.strokeStyle = 'rgba(80,180,255,0.9)'
    ctx.strokeRect(left, top, studW, studH)
    ctx.fillStyle = 'rgba(80,180,255,0.95)'
    ctx.beginPath()
    ctx.arc(anchorX, anchorY, 3 * dpr, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

export function StudTryOn() {
  const [shapeId, setShapeId] = useState<StudShapeId>('round')
  const [carat, setCarat] = useState<CaratOption>(1)
  const [debug, setDebug] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const earRef = useRef<HTMLImageElement | null>(null)
  const studCache = useRef<Map<string, HTMLImageElement>>(new Map())

  const shape = useMemo(
    () => studShapes.find((item) => item.id === shapeId) ?? studShapes[0],
    [shapeId],
  )

  useEffect(() => {
    let cancelled = false
    loadImage(asset('images/tryon/ear.jpg')).then((img) => {
      if (!cancelled) earRef.current = img
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const key = shape.id
    const cached = studCache.current.get(key)
    const ready = cached
      ? Promise.resolve(cached)
      : loadImage(asset(`images/tryon/${shape.id}.png`)).then((img) => {
          studCache.current.set(key, img)
          return img
        })

    const paint = async () => {
      const canvas = canvasRef.current
      const wrap = wrapRef.current
      if (!canvas || !wrap) return
      const ear = earRef.current ?? (await loadImage(asset('images/tryon/ear.jpg')))
      earRef.current = ear
      const stud = await ready
      if (cancelled) return
      const ctx = canvas.getContext('2d', { alpha: false })
      if (!ctx) return
      const rect = wrap.getBoundingClientRect()
      if (rect.width < 2 || rect.height < 2) return
      drawStudComposite(ctx, ear, stud, shape, carat, rect.width, rect.height, debug)
    }

    const ro = new ResizeObserver(() => {
      void paint()
    })
    if (wrapRef.current) ro.observe(wrapRef.current)
    void paint()

    return () => {
      cancelled = true
      ro.disconnect()
    }
  }, [shape, carat, debug])

  const isDev = import.meta.env.DEV

  return (
    <section id="stud-try-on" className="bg-[var(--bg-deep)] py-[clamp(4.5rem,9vw,7.5rem)]">
      <div className="shell">
        <div className="mb-10 max-w-2xl">
          <p className="type-small m-0 font-medium tracking-[0.08em] uppercase text-[var(--muted)]">
            Earrings
          </p>
          <h2 className="type-head m-0 mt-3">Stud placement</h2>
          <p className="type-body mt-4 m-0 text-[var(--muted)]">
            Choose a shape and carat to see how the stud sits on the ear. Scale follows face-up size
            through 4 carat.
          </p>
        </div>

        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <div ref={wrapRef} className="relative overflow-hidden bg-[var(--bg)] aspect-[3/4] w-full">
              <canvas
                ref={canvasRef}
                className="absolute inset-0 h-full w-full"
                role="img"
                aria-label={`${shape.label} stud at ${formatCarat(carat)} on earlobe`}
              />
            </div>
            <div className="mt-3 flex items-center justify-between gap-4">
              <p className="type-small m-0 text-[var(--muted)]">
                Preview only — proportions approximate face-up size on a standard lobe.
              </p>
              {isDev ? (
                <label className="type-small flex items-center gap-2 text-[var(--muted)]">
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

          <div className="flex flex-col gap-9 lg:col-span-5">
            <fieldset className="m-0 border-0 p-0">
              <legend className="type-small mb-4 font-medium tracking-[0.08em] uppercase text-[var(--muted)]">
                Shape
              </legend>
              <div
                className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3"
                role="listbox"
                aria-label="Stud shape"
              >
                {studShapes.map((item) => {
                  const active = item.id === shape.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => setShapeId(item.id)}
                      className={`type-small min-h-11 border px-3 py-2.5 text-left transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'border-[var(--line)] bg-transparent text-[var(--ink)] hover:border-[var(--muted)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <fieldset className="m-0 border-0 p-0">
              <legend className="type-small mb-4 font-medium tracking-[0.08em] uppercase text-[var(--muted)]">
                Carat weight
              </legend>
              <div className="flex flex-wrap gap-2" role="listbox" aria-label="Carat weight">
                {caratOptions.map((value) => {
                  const active = value === carat
                  return (
                    <button
                      key={value}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => setCarat(value)}
                      className={`type-small min-h-11 min-w-[3.5rem] border px-3 py-2.5 transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'border-[var(--line)] bg-transparent text-[var(--ink)] hover:border-[var(--muted)]'
                      }`}
                    >
                      {formatCarat(value)}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <div className="border-t border-[var(--line)] pt-6">
              <p className="type-lead m-0 font-medium tracking-[-0.01em]">
                {shape.label}
                <span className="text-[var(--muted)]"> · </span>
                {formatCarat(carat)}
                {!studTryOnConfig.caratMeansPerStud ? (
                  <span className="type-small text-[var(--muted)]"> TW</span>
                ) : null}
              </p>
              <p className="type-small mt-2 m-0 text-[var(--muted)]">
                Ask for the same shape in yellow or white gold from the earrings catalog.
              </p>
              <a
                className="btn mt-5"
                href={`mailto:info@akgemsinc.com?subject=${encodeURIComponent(
                  `Stud inquiry — ${shape.label} ${formatCarat(carat)}`,
                )}`}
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
