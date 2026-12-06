export type DbtyShapeId = 'round' | 'oval' | 'pear'

export type DbtyMetalId = 'yellow-gold' | 'white-gold'

export type FaceUpMm = {
  lengthMmAt1ct: number
  widthMmAt1ct?: number
}

export type DbtyShape = {
  id: DbtyShapeId
  label: string
  faceUp: FaceUpMm
  /** Carat options for this shape (config-driven). */
  carats: number[]
  /**
   * Bail / top attach point inside the pendant asset (normalized 0–1).
   * For DBTY, usually the top of the bezel where chain loops meet.
   */
  bail: { x: number; y: number }
  /** Pear tip direction when hanging. */
  pearPoint?: 'up' | 'down'
  vertical?: boolean
  /** Relative path under public/ for the pendant layer. */
  pendantSrc: string
}

/**
 * Tunable Diamonds by the Yard config.
 * Adjust anchors / px-per-mm / shadow / color after dropping real bust frames.
 */
export const dbtyConfig = {
  /** Bust turntable frame sequence. */
  bust: {
    frameCount: 36,
    /** public path pattern — {index} zero-padded to 3 digits */
    framePattern: 'images/dbty/bust/frame_{index}.webp',
    /** Fallback extension if webp missing */
    fallbackExt: 'jpg',
    /** Desktop pin scroll length */
    scrollVh: 180,
    /** Mobile pin scroll length */
    mobileScrollVh: 120,
    /** Scale/position tween over the scrub */
    startScale: 0.86,
    endScale: 1,
    startYPercent: 8,
    endYPercent: 0,
    /** Bust drifts toward right as it turns */
    startXPercent: 0,
    endXPercent: 10,
  },

  /**
   * Pendant hang point on the FINAL bust frame (normalized).
   * Tune with the debug overlay until the bail sits on the chain gap.
   */
  pendantAnchor: { x: 0.48, y: 0.52 },

  /**
   * Chain+stations layer placement on the final frame.
   * widthPercent is relative to the bust draw width.
   */
  chain: {
    src: 'images/dbty/layers/chain-stations-yg.png',
    /** Center of the chain asset aligned to pendantAnchor by default */
    anchor: { x: 0.5, y: 0.72 },
    widthPercent: 62,
    offsetXPercent: 0,
    offsetYPercent: -2,
  },

  /**
   * Bust calibration: chest panel width ≈ 120mm on a typical display bust.
   * Measure chest width in the final frame (px) / known mm → pxPerMm.
   */
  chestWidthPx: 420,
  chestWidthMm: 120,
  pxPerMm: 3.5,

  /** Extra metal rim around face-up stone (mm). */
  bezelRimMm: 0.65,

  /** Stone fill fraction inside the pendant asset square/bbox. */
  pendantAssetFill: 0.72,

  metals: [
    { id: 'yellow-gold' as const, label: 'Yellow gold', available: true },
    { id: 'white-gold' as const, label: 'White gold', available: false },
  ],

  perspective: {
    rotateDeg: -3,
    skewXDeg: -4,
    skewYDeg: 1.5,
  },

  contactShadow: {
    offsetXPx: 1.2,
    offsetYPx: 2.4,
    blurPx: 5,
    opacity: 0.32,
    color: 'rgba(70, 48, 28, 1)',
  },

  colorMatch: {
    warmth: 0.06,
    contrast: 0.9,
    brightness: 0.96,
    saturate: 0.94,
  },

  softness: {
    blurPx: 0.45,
    grainOpacity: 0.08,
  },

  crossfadeMs: 200,

  /**
   * Optional full-bust photographs for shape+carat+metal.
   * Key: `${shapeId}-${carat}-${metalId}` e.g. `round-3-yellow-gold`
   * When present, used instead of layered composite.
   */
  fullPhotos: {} as Record<string, string>,

  debug: false,
}

export const dbtyShapes: DbtyShape[] = [
  {
    id: 'round',
    label: 'Round',
    faceUp: { lengthMmAt1ct: 6.4 },
    carats: [1, 1.5, 2, 2.5, 3, 3.5, 4],
    bail: { x: 0.5, y: 0.08 },
    pendantSrc: 'images/dbty/layers/pendant-round-yg.png',
  },
  {
    id: 'oval',
    label: 'Oval',
    faceUp: { lengthMmAt1ct: 7.7, widthMmAt1ct: 5.4 },
    carats: [1.5, 2, 2.5, 3, 3.5, 4],
    bail: { x: 0.5, y: 0.06 },
    vertical: true,
    pendantSrc: 'images/dbty/layers/pendant-oval-yg.png',
  },
  {
    id: 'pear',
    label: 'Pear',
    faceUp: { lengthMmAt1ct: 8.5, widthMmAt1ct: 5.5 },
    carats: [1.5, 2, 2.5, 3, 3.5, 4],
    bail: { x: 0.5, y: 0.1 },
    vertical: true,
    pearPoint: 'down',
    pendantSrc: 'images/dbty/layers/pendant-pear-yg.png',
  },
]

export function caratScale(carat: number): number {
  return Math.cbrt(carat)
}

export function faceUpMm(shape: DbtyShape, carat: number): { lengthMm: number; widthMm: number } {
  const s = caratScale(carat)
  const lengthMm = shape.faceUp.lengthMmAt1ct * s
  const widthMm = (shape.faceUp.widthMmAt1ct ?? shape.faceUp.lengthMmAt1ct) * s
  return { lengthMm, widthMm }
}

/** Pendant display width in CSS px for a given bust draw width. */
export function pendantDisplayWidthPx(
  shape: DbtyShape,
  carat: number,
  bustDrawWidthPx: number,
): number {
  const { lengthMm, widthMm } = faceUpMm(shape, carat)
  const stoneMm = Math.max(lengthMm, widthMm) + dbtyConfig.bezelRimMm * 2
  const stonePx = stoneMm * dbtyConfig.pxPerMm * (bustDrawWidthPx / 900)
  return stonePx / dbtyConfig.pendantAssetFill
}

export function formatCarat(carat: number): string {
  return `${carat} ct`
}

export function formatSelection(
  shape: DbtyShape,
  carat: number,
  metalId: DbtyMetalId,
): string {
  const metal = dbtyConfig.metals.find((m) => m.id === metalId)?.label ?? metalId
  return `${shape.label} · ${formatCarat(carat)} · ${metal}`
}

export function fullPhotoKey(shapeId: DbtyShapeId, carat: number, metalId: DbtyMetalId): string {
  return `${shapeId}-${carat}-${metalId}`
}

export function bustFrameSrc(index: number): string {
  const padded = String(index).padStart(3, '0')
  return dbtyConfig.bust.framePattern.replace('{index}', padded)
}
