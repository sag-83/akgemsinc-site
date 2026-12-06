export type StudShapeId =
  | 'round'
  | 'princess'
  | 'cushion'
  | 'radiant'
  | 'oval'
  | 'pear'
  | 'marquise'
  | 'emerald'
  | 'asscher'
  | 'baguette'
  | 'heart'
  | 'trillion'
  | 'toi-et-moi'

export type CaratOption = (typeof caratOptions)[number]

export type FaceUpMm = {
  /** Face-up length (mm) at 1.00 ct per stone. Width derived when omitted. */
  lengthMmAt1ct: number
  /** Face-up width (mm) at 1.00 ct. Defaults to length for rounds / squares. */
  widthMmAt1ct?: number
}

export type StudShape = {
  id: StudShapeId
  label: string
  faceUp: FaceUpMm
  /**
   * Post point inside the asset (normalized 0–1).
   * Where the post would exit the back of the setting — usually stone center.
   */
  post: { x: number; y: number }
  /** Default orientation: elongated shapes sit vertical. */
  vertical?: boolean
  /** Pear tip direction when vertical. */
  pearPoint?: 'up' | 'down'
}

/**
 * Tunable try-on config. Adjust these values visually; the canvas compositor
 * reads them every render.
 */
export const studTryOnConfig = {
  /** Piercing anchor on ear.jpg (normalized). */
  piercing: { x: 0.5012, y: 0.585 },

  /**
   * Ear plate calibration: average adult ear ≈ 60 mm tall.
   * Measure helix-top → lobe-bottom on ear.jpg and set earHeightPx.
   * pxPerMm = earHeightPx / earHeightMm (currently 996 / 60 ≈ 16.6).
   */
  earHeightPx: 996,
  earHeightMm: 60,
  pxPerMm: 16.6,

  /**
   * Carat options mean weight PER STUD when false = total weight for the pair
   * (TW). A 4 ct TW pair → 2 ct per stud when caratMeansPerStud is false.
   */
  caratMeansPerStud: true,

  /** Slight perspective so the stud sits on the lobe plane (deg / skew). */
  perspective: {
    rotateDeg: -4,
    skewXDeg: -2,
    skewYDeg: 1,
  },

  /** Contact shadow — light comes from upper left. */
  contactShadow: {
    offsetXPx: 1.5,
    offsetYPx: 2.5,
    blurPx: 4.5,
    opacity: 0.38,
    color: 'rgba(62, 38, 24, 1)',
  },

  /** Soft AO ring under the setting. */
  ambientOcclusion: {
    spreadPx: 3,
    opacity: 0.22,
    color: 'rgba(70, 42, 28, 1)',
  },

  /** Warm / soften the stone to match ear photo. */
  colorMatch: {
    warmth: 0.08,
    contrast: 0.88,
    brightness: 0.94,
    saturate: 0.92,
  },

  /** Match photo softness + grain. */
  softness: {
    blurPx: 0.55,
    grainOpacity: 0.09,
  },

  /** Dev-only: draw piercing + post + bounding box. */
  debug: false,
} as const

/** Approximate face-up mm tables (per stone at 1.00 ct). Scaled by ∛carat. */
export const studShapes: StudShape[] = [
  { id: 'round', label: 'Round', faceUp: { lengthMmAt1ct: 6.4 }, post: { x: 0.5, y: 0.5 } },
  {
    id: 'princess',
    label: 'Princess',
    faceUp: { lengthMmAt1ct: 5.5 },
    post: { x: 0.5, y: 0.5 },
  },
  {
    id: 'cushion',
    label: 'Cushion',
    faceUp: { lengthMmAt1ct: 5.9, widthMmAt1ct: 5.6 },
    post: { x: 0.5, y: 0.5 },
  },
  {
    id: 'radiant',
    label: 'Radiant',
    faceUp: { lengthMmAt1ct: 6.5, widthMmAt1ct: 5.5 },
    post: { x: 0.5, y: 0.5 },
    vertical: true,
  },
  {
    id: 'oval',
    label: 'Oval',
    faceUp: { lengthMmAt1ct: 7.7, widthMmAt1ct: 5.4 },
    post: { x: 0.5, y: 0.5 },
    vertical: true,
  },
  {
    id: 'pear',
    label: 'Pear',
    faceUp: { lengthMmAt1ct: 8.5, widthMmAt1ct: 5.5 },
    post: { x: 0.5, y: 0.55 },
    vertical: true,
    pearPoint: 'up',
  },
  {
    id: 'marquise',
    label: 'Marquise',
    faceUp: { lengthMmAt1ct: 10.0, widthMmAt1ct: 5.0 },
    post: { x: 0.5, y: 0.5 },
    vertical: true,
  },
  {
    id: 'emerald',
    label: 'Emerald',
    faceUp: { lengthMmAt1ct: 7.0, widthMmAt1ct: 5.2 },
    post: { x: 0.5, y: 0.5 },
    vertical: true,
  },
  {
    id: 'asscher',
    label: 'Asscher',
    faceUp: { lengthMmAt1ct: 5.5 },
    post: { x: 0.5, y: 0.5 },
  },
  {
    id: 'baguette',
    label: 'Baguette',
    faceUp: { lengthMmAt1ct: 7.2, widthMmAt1ct: 3.0 },
    post: { x: 0.5, y: 0.5 },
    vertical: true,
  },
  { id: 'heart', label: 'Heart', faceUp: { lengthMmAt1ct: 6.5 }, post: { x: 0.5, y: 0.52 } },
  {
    id: 'trillion',
    label: 'Trillion',
    faceUp: { lengthMmAt1ct: 6.5 },
    post: { x: 0.5, y: 0.55 },
  },
  {
    id: 'toi-et-moi',
    label: 'Pear & emerald',
    faceUp: { lengthMmAt1ct: 11.5, widthMmAt1ct: 7.0 },
    post: { x: 0.5, y: 0.5 },
    vertical: true,
  },
]

export const caratOptions = [0.5, 0.75, 1, 1.5, 2, 2.5, 3, 3.5, 4] as const

/** Round face-up diameter (mm) reference checkpoints. */
export const roundDiameterMm: Record<number, number> = {
  0.5: 5.1,
  0.75: 5.8,
  1: 6.4,
  1.5: 7.4,
  2: 8.1,
  2.5: 8.7,
  3: 9.3,
  3.5: 9.8,
  4: 10.2,
}

export function caratScale(carat: number): number {
  return Math.cbrt(carat)
}

export function effectiveCarat(carat: number): number {
  return studTryOnConfig.caratMeansPerStud ? carat : carat / 2
}

/** Face-up size in mm for a shape at the given labeled carat. */
export function faceUpMm(shape: StudShape, carat: number): { lengthMm: number; widthMm: number } {
  const ct = effectiveCarat(carat)
  const scale = caratScale(ct)
  const lengthMm = shape.faceUp.lengthMmAt1ct * scale
  const widthMm = (shape.faceUp.widthMmAt1ct ?? shape.faceUp.lengthMmAt1ct) * scale
  return { lengthMm, widthMm }
}

/** Display width of the stud asset in CSS px for a given ear preview width. */
export function studDisplayWidthPx(shape: StudShape, carat: number, earPreviewWidthPx: number): number {
  const { widthMm, lengthMm } = faceUpMm(shape, carat)
  // Asset is letterboxed square; size by the larger face-up axis so the stone
  // matches real mm inside the square frame (~stone fills ~78% of asset).
  const stoneMm = Math.max(widthMm, lengthMm)
  const stonePx = stoneMm * studTryOnConfig.pxPerMm * (earPreviewWidthPx / 900)
  const assetFill = 0.78
  return stonePx / assetFill
}

export function formatCarat(carat: number): string {
  return `${carat} ct`
}
