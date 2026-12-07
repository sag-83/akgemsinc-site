import {
  centerMmScale,
  centerSprite,
  dbtyConfig,
  stationSprite,
  type DbtyOrientation,
  type DbtyShapeId,
  type Pt,
} from '../data/diamondsByTheYard'

const FW = dbtyConfig.frames.width
const FH = dbtyConfig.frames.height

/* ------------------------------------------------------------------ camera */

export type View = { k: number; tx: number; ty: number }
export type Rect = { x: number; y: number; w: number; h: number }

export type Zoom = {
  /** 0 = the scroll framing, 1 = fully zoomed on the necklace (mobile tap-to-zoom). */
  t: number
}

/**
 * Frame-px → css-px transform. The frame is transparent around the bust, so the stage
 * simply fits a subject box (frame px) inside itself, centred — on a short mobile stage that
 * box is the bust from the cap to just under the center stone, so nothing is cropped.
 * The optional tap-zoom eases toward the necklace.
 */
export function computeView(w: number, h: number, box: Rect, zoom?: Zoom): View {
  const k0 = Math.min(w / box.w, h / box.h)
  const z = zoom?.t ?? 0
  const bx = box.x + box.w / 2
  const by = box.y + box.h / 2
  if (z <= 0) return { k: k0, tx: w / 2 - bx * k0, ty: h / 2 - by * k0 }
  const { scale, focus } = dbtyConfig.tapZoom
  const k = k0 * (1 + (scale - 1) * z)
  const fx = bx + (focus.x - bx) * z
  const fy = by + (focus.y - by) * z
  return { k, tx: w / 2 - fx * k, ty: h / 2 - fy * k }
}

/* --------------------------------------------------------------- geometry */

type Bez = [Pt, Pt, Pt, Pt]

function bez(b: Bez, t: number): Pt {
  const u = 1 - t
  const a = u * u * u
  const c = 3 * u * u * t
  const d = 3 * u * t * t
  const e = t * t * t
  return {
    x: a * b[0].x + c * b[1].x + d * b[2].x + e * b[3].x,
    y: a * b[0].y + c * b[1].y + d * b[2].y + e * b[3].y,
  }
}

/** Arc-length parameterised polyline of a cubic bezier. */
class Path {
  pts: Pt[] = []
  len: number[] = [0]
  constructor(b: Bez, n = 600) {
    for (let i = 0; i <= n; i += 1) this.pts.push(bez(b, i / n))
    for (let i = 1; i <= n; i += 1) {
      const p = this.pts[i]
      const q = this.pts[i - 1]
      this.len.push(this.len[i - 1] + Math.hypot(p.x - q.x, p.y - q.y))
    }
  }
  get total() {
    return this.len[this.len.length - 1]
  }
  /** Point + unit tangent at arc length s. */
  at(s: number): { p: Pt; tx: number; ty: number } {
    const L = this.len
    const target = Math.min(Math.max(s, 0), this.total)
    let lo = 0
    let hi = L.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (L[mid] < target) lo = mid
      else hi = mid
    }
    const seg = L[hi] - L[lo] || 1
    const f = (target - L[lo]) / seg
    const a = this.pts[lo]
    const b = this.pts[hi]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const dl = Math.hypot(dx, dy) || 1
    return { p: { x: a.x + dx * f, y: a.y + dy * f }, tx: dx / dl, ty: dy / dl }
  }
}

/* ----------------------------------------------------------------- layout */

export type Selection = {
  shape: DbtyShapeId
  orientation: DbtyOrientation
  carat: number
}

export type NecklaceLayout = {
  pendant: { x: number; y: number; w: number; h: number; scale: number }
  attachL: Pt
  attachR: Pt
  ringL: Pt
  ringR: Pt
  left: Path
  right: Path
  leftBez: Bez
  rightBez: Bez
  stations: Pt[]
}

/** Apply the chest-plane perspective (about the hang point) to a frame-px point. */
function persp(p: Pt): Pt {
  const { hangPoint, perspective } = dbtyConfig.necklace
  const dx = (p.x - hangPoint.x) * perspective.scaleX
  const dy = p.y - hangPoint.y + dx * Math.tan((perspective.skewYDeg * Math.PI) / 180)
  return { x: hangPoint.x + dx, y: hangPoint.y + dy }
}

export function layoutNecklace(sel: Selection): NecklaceLayout {
  const n = dbtyConfig.necklace
  const sprite = centerSprite(sel.shape, sel.orientation)
  // sprite px → frame px
  const s = (n.pxPerMm * centerMmScale(sel.carat)) / sprite.pxPerMm
  const midX = (sprite.attach.left.x + sprite.attach.right.x) / 2
  const midY = (sprite.attach.left.y + sprite.attach.right.y) / 2
  // place sprite so its attach midpoint sits on the hang point (pre-perspective)
  const ox = n.hangPoint.x - midX * s
  const oy = n.hangPoint.y - midY * s
  const ringR = (n.jumpRing.outerMm / 2) * n.pxPerMm
  const toFrame = (a: { x: number; y: number; nx: number; ny: number }, push: number): Pt =>
    persp({ x: ox + a.x * s + a.nx * push, y: oy + a.y * s + a.ny * push })
  const attachL = toFrame(sprite.attach.left, 0)
  const attachR = toFrame(sprite.attach.right, 0)
  // ring centre sits just outside the rim; chain ends at the ring's outer edge
  const ringL = toFrame(sprite.attach.left, ringR * 0.8)
  const ringR2 = toFrame(sprite.attach.right, ringR * 0.8)
  const endL = toFrame(sprite.attach.left, ringR * 1.7)
  const endR = toFrame(sprite.attach.right, ringR * 1.7)

  const leftBez: Bez = [n.neckLeft, n.leftC1, n.leftC2, endL]
  const rightBez: Bez = [n.neckRight, n.rightC1, n.rightC2, endR]
  const left = new Path(leftBez)
  const right = new Path(rightBez)
  const stations: Pt[] = []
  for (const mm of n.stationsMm) {
    stations.push(left.at(left.total - mm * n.pxPerMm).p)
    stations.push(right.at(right.total - mm * n.pxPerMm).p)
  }
  return {
    pendant: { x: ox, y: oy, w: sprite.w * s, h: sprite.h * s, scale: s },
    attachL,
    attachR,
    ringL,
    ringR: ringR2,
    left,
    right,
    leftBez,
    rightBez,
    stations,
  }
}

/* ----------------------------------------------------------------- drawing */

type Palette = { dark: string; mid: string; light: string; spec: string }

/** One cable link. face=true: seen flat (open oval). face=false: edge-on bar. */
function drawLink(
  ctx: CanvasRenderingContext2D,
  p: Pt,
  ang: number,
  lengthPx: number,
  widthPx: number,
  wirePx: number,
  face: boolean,
  pal: Palette,
) {
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate(ang)
  const rx = lengthPx / 2 - wirePx / 2
  const ry = face ? widthPx / 2 - wirePx / 2 : wirePx * 0.35
  // dark outline
  ctx.lineWidth = wirePx * 1.25
  ctx.strokeStyle = pal.dark
  ctx.beginPath()
  ctx.ellipse(0, 0, rx, Math.max(ry, 0.01), 0, 0, Math.PI * 2)
  ctx.stroke()
  // body
  ctx.lineWidth = wirePx * 0.85
  ctx.strokeStyle = pal.mid
  ctx.stroke()
  // light from upper-left: highlight on the upper half of the ring
  ctx.lineWidth = wirePx * 0.4
  ctx.strokeStyle = pal.light
  ctx.beginPath()
  ctx.ellipse(-wirePx * 0.1, -wirePx * 0.15, rx, Math.max(ry, 0.01), 0, Math.PI * 1.05, Math.PI * 1.75)
  ctx.stroke()
  if (face) {
    ctx.fillStyle = pal.spec
    ctx.globalAlpha = 0.85
    ctx.beginPath()
    ctx.arc(-rx * 0.45, -ry * 0.8, wirePx * 0.22, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawChain(ctx: CanvasRenderingContext2D, path: Path, pal: Palette) {
  const n = dbtyConfig.necklace
  const L = n.link.lengthMm * n.pxPerMm
  const W = n.link.widthMm * n.pxPerMm
  const wire = n.link.wireMm * n.pxPerMm
  // interlocking cable chain: centres spaced by inner length
  const pitch = L - wire * 1.6
  let i = 0
  for (let s = pitch / 2; s < path.total; s += pitch) {
    const { p, tx, ty } = path.at(s)
    drawLink(ctx, p, Math.atan2(ty, tx), L, W, wire, i % 2 === 0, pal)
    i += 1
  }
}

function drawJumpRing(ctx: CanvasRenderingContext2D, c: Pt, toward: Pt, pal: Palette) {
  const n = dbtyConfig.necklace
  const r = (n.jumpRing.outerMm / 2) * n.pxPerMm
  const wire = n.jumpRing.wireMm * n.pxPerMm
  const ang = Math.atan2(toward.y - c.y, toward.x - c.x)
  ctx.save()
  ctx.translate(c.x, c.y)
  ctx.rotate(ang)
  ctx.lineWidth = wire * 1.25
  ctx.strokeStyle = pal.dark
  ctx.beginPath()
  ctx.ellipse(0, 0, r - wire / 2, (r - wire / 2) * 0.7, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = wire * 0.85
  ctx.strokeStyle = pal.mid
  ctx.stroke()
  ctx.lineWidth = wire * 0.35
  ctx.strokeStyle = pal.light
  ctx.beginPath()
  ctx.ellipse(0, 0, r - wire / 2, (r - wire / 2) * 0.7, 0, Math.PI * 1.1, Math.PI * 1.8)
  ctx.stroke()
  ctx.restore()
}

/** Draw an image through the chest-plane perspective with its top-left at (x, y) in frame px. */
function drawPerspImage(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const { hangPoint, perspective } = dbtyConfig.necklace
  const sk = Math.tan((perspective.skewYDeg * Math.PI) / 180)
  ctx.save()
  ctx.translate(hangPoint.x, hangPoint.y)
  // x' = sx*dx ; y' = dy + sx*dx*sk
  ctx.transform(perspective.scaleX, perspective.scaleX * sk, 0, 1, 0, 0)
  ctx.drawImage(img, x - hangPoint.x, y - hangPoint.y, w, h)
  ctx.restore()
}

/** Silhouette of an image filled with a colour or pattern (alpha preserved). */
function silhouette(img: HTMLImageElement, fill: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas')
  c.width = img.naturalWidth
  c.height = img.naturalHeight
  const g = c.getContext('2d')
  if (g) {
    g.drawImage(img, 0, 0)
    g.globalCompositeOperation = 'source-in'
    fill(g, c.width, c.height)
  }
  return c
}

const cupCache = new WeakMap<HTMLImageElement, { front: HTMLCanvasElement; back: HTMLCanvasElement; gallery: HTMLCanvasElement }>()

/**
 * The bezel is a cup, not a sticker: the chest is turned, so its side wall shows.
 * Painter's-algorithm extrusion of the setting's silhouette along the view direction —
 * back rim, the open gallery (dark, with gold posts), then the polished front rim —
 * and finally the face on top. All opaque gold; no transparency on the jewelry.
 */
function drawCup(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  depthPx: number,
  gallery: [number, number] | null,
  persp: boolean,
) {
  const { dir, colors } = dbtyConfig.necklace.depth
  let set = cupCache.get(img)
  if (!set) {
    const front = silhouette(img, (g, cw, ch) => {
      const grad = g.createLinearGradient(0, 0, cw, ch)
      grad.addColorStop(0, colors.rimLight)
      grad.addColorStop(1, colors.rimMid)
      g.fillStyle = grad
      g.fillRect(0, 0, cw, ch)
    })
    const back = silhouette(img, (g, cw, ch) => {
      g.fillStyle = colors.rimDark
      g.fillRect(0, 0, cw, ch)
    })
    const gal = silhouette(img, (g, cw, ch) => {
      g.fillStyle = colors.gallery
      g.fillRect(0, 0, cw, ch)
      // gold posts running along the depth direction
      const tile = document.createElement('canvas')
      // wide windows between slim posts, like the open gallery on the real 3.10 ct
      const period = Math.max(40, Math.round(cw / 6.5))
      tile.width = period
      tile.height = period
      const t = tile.getContext('2d')
      if (t) {
        t.fillStyle = colors.post
        t.fillRect(0, 0, Math.round(period * 0.16), period)
      }
      const pat = g.createPattern(tile, 'repeat')
      if (pat) {
        const ang = Math.atan2(dir.y, dir.x) - Math.PI / 2
        pat.setTransform(new DOMMatrix().rotate((ang * 180) / Math.PI))
        g.fillStyle = pat
        g.fillRect(0, 0, cw, ch)
      }
    })
    set = { front, back, gallery: gal }
    cupCache.set(img, set)
  }
  const len = Math.hypot(dir.x, dir.y) || 1
  const ux = dir.x / len
  const uy = dir.y / len
  const steps = Math.max(4, Math.ceil(depthPx * 3))
  for (let i = steps; i >= 1; i -= 1) {
    const f = i / steps
    const layer = gallery && f > gallery[0] && f < gallery[1] ? set.gallery : f >= (gallery?.[1] ?? 0.6) ? set.back : set.front
    const ox = ux * depthPx * f
    const oy = uy * depthPx * f
    if (persp) drawPerspImage(ctx, layer, x + ox, y + oy, w, h)
    else ctx.drawImage(layer, x + ox, y + oy, w, h)
  }
  if (persp) drawPerspImage(ctx, img, x, y, w, h)
  else ctx.drawImage(img, x, y, w, h)
}

let grainTile: HTMLCanvasElement | null = null
function grain(): HTMLCanvasElement {
  if (grainTile) return grainTile
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const g = c.getContext('2d')
  if (g) {
    const img = g.createImageData(128, 128)
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 128 + (Math.random() - 0.5) * 255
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

export type JewelryAssets = {
  center: HTMLImageElement | null
  station: HTMLImageElement | null
}

/**
 * Build the jewelry layer (with its contact shadow baked in) in frame px × scale.
 * Returns an offscreen canvas the stage draws with the same transform as the bust.
 */
export function buildJewelryLayer(
  sel: Selection,
  assets: JewelryAssets,
  scale: number,
  /** Render only this frame-px region (used for the sharp loupe crops). Default: whole frame. */
  region: Rect = { x: 0, y: 0, w: FW, h: FH },
): HTMLCanvasElement {
  const n = dbtyConfig.necklace
  const r = dbtyConfig.render
  const pal = dbtyConfig.metal.chain
  const lay = layoutNecklace(sel)

  const W = Math.round(region.w * scale)
  const H = Math.round(region.h * scale)
  const ox = -region.x * scale
  const oy = -region.y * scale

  // 1) jewelry only
  const jew = document.createElement('canvas')
  jew.width = W
  jew.height = H
  const j = jew.getContext('2d')
  if (!j) return jew
  j.setTransform(scale, 0, 0, scale, ox, oy)
  j.imageSmoothingEnabled = true
  j.imageSmoothingQuality = 'high'

  drawChain(j, lay.left, pal)
  drawChain(j, lay.right, pal)

  const depth = n.depth
  const viewDepth = (mm: number) => mm * depth.visible * n.pxPerMm

  // stations (small bezel cups) sit on the chain — chain enters at the sides
  if (assets.station) {
    const sprite = stationSprite()
    const ss = n.pxPerMm / sprite.pxPerMm
    for (const p of lay.stations) {
      const w = sprite.w * ss * n.perspective.scaleX
      const h = sprite.h * ss
      drawCup(j, assets.station, p.x - sprite.cx * ss * n.perspective.scaleX, p.y - sprite.cy * ss, w, h, viewDepth(depth.stationMm), null, false)
    }
  }

  // jump rings, then the center bezel cup over them (own layer → its own, deeper shadow)
  drawJumpRing(j, lay.ringL, lay.left.at(lay.left.total - 1).p, pal)
  drawJumpRing(j, lay.ringR, lay.right.at(lay.right.total - 1).p, pal)
  const pend = document.createElement('canvas')
  pend.width = W
  pend.height = H
  const pg = pend.getContext('2d')
  if (pg && assets.center) {
    pg.setTransform(scale, 0, 0, scale, ox, oy)
    pg.imageSmoothingQuality = 'high'
    drawCup(pg, assets.center, lay.pendant.x, lay.pendant.y, lay.pendant.w, lay.pendant.h, viewDepth(depth.centerMm) * centerMmScale(sel.carat), depth.gallery, true)
    j.setTransform(1, 0, 0, 1, 0, 0)
    j.drawImage(pend, 0, 0)
    j.setTransform(scale, 0, 0, scale, ox, oy)
  }

  // match the photo: warm tint + grain on jewelry pixels only (layer stays opaque)
  j.setTransform(1, 0, 0, 1, 0, 0)
  j.globalCompositeOperation = 'source-atop'
  j.fillStyle = r.warmTint
  j.fillRect(0, 0, W, H)
  if (r.grain > 0) {
    j.globalAlpha = r.grain
    const pat = j.createPattern(grain(), 'repeat')
    if (pat) {
      j.fillStyle = pat
      j.fillRect(0, 0, W, H)
    }
    j.globalAlpha = 1
  }
  j.globalCompositeOperation = 'source-over'

  // 2) composite: contact shadow + softened jewelry
  const out = document.createElement('canvas')
  out.width = W
  out.height = H
  const o = out.getContext('2d')
  if (!o) return jew
  const px = n.pxPerMm * scale
  if (pg) {
    // the cup stands off the linen: a longer, softer shadow down-right of the center stone
    const FAR = W + H + 1000
    const ps = r.pendantShadow
    o.shadowColor = ps.color
    o.shadowBlur = ps.blurMm * px
    o.shadowOffsetX = FAR + ps.offsetMm.x * px * centerMmScale(sel.carat)
    o.shadowOffsetY = ps.offsetMm.y * px * centerMmScale(sel.carat)
    o.drawImage(pend, -FAR, 0)
  }
  o.shadowColor = r.shadow.color
  o.shadowBlur = r.shadow.blurMm * px
  o.shadowOffsetX = r.shadow.offsetMm.x * px
  o.shadowOffsetY = r.shadow.offsetMm.y * px
  const soften = r.softenPx * scale
  if (soften > 0 && 'filter' in o) o.filter = `blur(${soften.toFixed(2)}px)`
  o.drawImage(jew, 0, 0)
  return out
}

/* ------------------------------------------------------------------ glint */

/**
 * The lock-in beat: a single soft star-glint that blooms on the center stone's upper-left
 * facets and fades (t: 0→1). Additive light over the stone only — the stone stays opaque.
 */
export function drawGlint(ctx: CanvasRenderingContext2D, sel: Selection, t: number) {
  const lay = layoutNecklace(sel)
  const cx = lay.pendant.x + lay.pendant.w * 0.42
  const cy = lay.pendant.y + lay.pendant.h * 0.4
  const size = Math.max(lay.pendant.w, lay.pendant.h)
  const bell = Math.sin(Math.PI * t) ** 1.5
  if (bell <= 0.001) return
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const bloom = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.5)
  bloom.addColorStop(0, `rgba(255, 252, 240, ${0.55 * bell})`)
  bloom.addColorStop(0.35, `rgba(255, 246, 225, ${0.18 * bell})`)
  bloom.addColorStop(1, 'rgba(255, 246, 225, 0)')
  ctx.fillStyle = bloom
  ctx.fillRect(cx - size, cy - size, size * 2, size * 2)
  // four-point star, rotating a few degrees as it blooms
  ctx.translate(cx, cy)
  ctx.rotate((-12 + 18 * t) * (Math.PI / 180))
  const len = size * (0.45 + 0.5 * bell)
  for (const [ang, k] of [[0, 1], [Math.PI / 2, 0.8], [Math.PI / 4, 0.35], [-Math.PI / 4, 0.35]] as const) {
    ctx.save()
    ctx.rotate(ang)
    const g = ctx.createLinearGradient(-len * k, 0, len * k, 0)
    g.addColorStop(0, 'rgba(255,255,255,0)')
    g.addColorStop(0.5, `rgba(255,255,250,${0.85 * bell})`)
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(-len * k, -size * 0.012, len * k * 2, size * 0.024)
    ctx.restore()
  }
  ctx.restore()
}

/* ------------------------------------------------------------------ debug */

export function drawDebug(ctx: CanvasRenderingContext2D, sel: Selection) {
  const n = dbtyConfig.necklace
  const lay = layoutNecklace(sel)
  const dot = (p: Pt, c: string, r = 4) => {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.save()
  ctx.lineWidth = 1
  for (const b of [lay.leftBez, lay.rightBez]) {
    ctx.strokeStyle = 'rgba(0,140,255,0.6)'
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(b[0].x, b[0].y)
    ctx.lineTo(b[1].x, b[1].y)
    ctx.moveTo(b[3].x, b[3].y)
    ctx.lineTo(b[2].x, b[2].y)
    ctx.stroke()
    ctx.setLineDash([])
    dot(b[0], '#e11', 5)
    dot(b[1], '#08f', 4)
    dot(b[2], '#08f', 4)
  }
  dot(n.hangPoint, '#f0f', 5)
  dot(lay.attachL, '#0a0', 3)
  dot(lay.attachR, '#0a0', 3)
  for (const s of lay.stations) dot(s, '#fa0', 3)
  ctx.strokeStyle = 'rgba(255,0,200,0.8)'
  ctx.strokeRect(lay.pendant.x, lay.pendant.y, lay.pendant.w, lay.pendant.h)
  ctx.font = '12px ui-monospace, monospace'
  ctx.fillStyle = '#111'
  ctx.fillText(
    `L strand ${(lay.left.total / n.pxPerMm).toFixed(0)}mm · R strand ${(lay.right.total / n.pxPerMm).toFixed(0)}mm`,
    16,
    FH - 16,
  )
  ctx.restore()
}

/* ------------------------------------------------------------------ loupes */

export type LoupeTarget = 'center' | 'station'
export type LoupeSpec = {
  target: LoupeTarget
  at: Pt
  r: number
  zoom: number
  label: string
  /** which station (layout order: L24, R24, L52, R52, L80, R80) */
  station?: number
}

/** Where a loupe looks (frame px) and the region its sharp crop must cover. */
export function loupeFocus(sel: Selection, spec: LoupeSpec): { p: Pt; reach: number; region: Rect } {
  const lay = layoutNecklace(sel)
  let p: Pt
  let reach: number
  if (spec.target === 'center') {
    p = { x: lay.pendant.x + lay.pendant.w / 2, y: lay.pendant.y + lay.pendant.h / 2 }
    reach = Math.max(lay.pendant.w, lay.pendant.h) / 2
  } else {
    // one station diamond and a little chain on either side of it
    p = lay.stations[spec.station ?? 0] ?? lay.stations[0]
    reach = 4.5 * dbtyConfig.necklace.pxPerMm / 2
  }
  const half = (spec.r / spec.zoom) * 1.1
  return { p, reach, region: { x: p.x - half, y: p.y - half, w: half * 2, h: half * 2 } }
}

/**
 * A magnifier: leader line from the piece to a circular lens showing the bust and a sharp,
 * high-resolution crop of the jewelry. t (0–1) animates it in. k = css px per frame px.
 */
export function drawLoupe(
  ctx: CanvasRenderingContext2D,
  spec: LoupeSpec,
  focus: { p: Pt; reach: number; region: Rect },
  crop: HTMLCanvasElement | null,
  bust: CanvasImageSource | null,
  t: number,
  k: number,
) {
  if (t <= 0.001) return
  const { p, reach, region } = focus
  const { at, r, zoom } = spec
  const e = 1 - Math.pow(1 - t, 3)
  const dx = at.x - p.x
  const dy = at.y - p.y
  const dist = Math.hypot(dx, dy) || 1
  const ux = dx / dist
  const uy = dy / dist
  ctx.save()

  // leader line draws out from the piece toward the lens
  const x0 = p.x + ux * (reach + 3 / k)
  const y0 = p.y + uy * (reach + 3 / k)
  const x1 = at.x - ux * r
  const y1 = at.y - uy * r
  const lineT = Math.min(1, e * 1.4)
  ctx.strokeStyle = `rgba(60, 48, 34, ${0.55 * e})`
  ctx.lineWidth = 1 / k
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x0 + (x1 - x0) * lineT, y0 + (y1 - y0) * lineT)
  ctx.stroke()
  ctx.fillStyle = `rgba(60, 48, 34, ${0.7 * e})`
  ctx.beginPath()
  ctx.arc(x0, y0, 1.6 / k, 0, Math.PI * 2)
  ctx.fill()

  // the lens grows in from where the line lands
  const lt = Math.max(0, Math.min(1, (t - 0.25) / 0.75))
  const le = 1 - Math.pow(1 - lt, 3)
  if (le > 0.001) {
    const rr = r * (0.82 + 0.18 * le)
    ctx.globalAlpha = le
    // soft drop shadow
    ctx.save()
    ctx.shadowColor = 'rgba(60, 44, 28, 0.22)'
    ctx.shadowBlur = 18 * k
    ctx.shadowOffsetY = 6 * k
    ctx.fillStyle = '#f4efe6'
    ctx.beginPath()
    ctx.arc(at.x, at.y, rr, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    ctx.save()
    ctx.beginPath()
    ctx.arc(at.x, at.y, rr, 0, Math.PI * 2)
    ctx.clip()
    ctx.translate(at.x, at.y)
    ctx.scale(zoom, zoom)
    ctx.translate(-p.x, -p.y)
    ctx.imageSmoothingQuality = 'high'
    if (bust) ctx.drawImage(bust, 0, 0, FW, FH)
    if (crop) ctx.drawImage(crop, region.x, region.y, region.w, region.h)
    ctx.restore()

    // rim: hairline ink ring with a light inner edge
    ctx.lineWidth = 1 / k
    ctx.strokeStyle = 'rgba(255, 252, 245, 0.9)'
    ctx.beginPath()
    ctx.arc(at.x, at.y, rr - 1.5 / k, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(60, 48, 34, 0.45)'
    ctx.beginPath()
    ctx.arc(at.x, at.y, rr, 0, Math.PI * 2)
    ctx.stroke()

    // label under the lens
    ctx.font = `500 ${11 / k}px Manrope, ui-sans-serif, system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.fillStyle = 'rgba(70, 58, 44, 0.85)'
    ctx.fillText(spec.label.toUpperCase(), at.x, at.y + rr + 8 / k)
  }
  ctx.restore()
}
