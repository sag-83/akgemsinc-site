import { studSprites } from './studSprites.generated'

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

export type StudMetalId = 'yg' | 'wg'
export type CaratOption = (typeof caratOptions)[number]

export type StudShape = {
  id: StudShapeId
  label: string
  /**
   * Face-up length × width (mm) at 1.00 ct per stone, long axis vertical.
   * Must match SIZES in scripts/studs/build_studs.py (the sprites are drawn at these sizes).
   * Size scales with ∛carat. For 'toi-et-moi' the carat is split across the two stones.
   */
  mmAt1ct: { length: number; width: number }
}

/**
 * Every tunable for the stud try-on lives here.
 * Ear-photo coordinates are pixels on public/images/tryon/ear.jpg (900 × 1200).
 * Turn on the dev "Debug anchors" toggle to see the anchor, post and stone box.
 */
export const studTryOnConfig = {
  ear: {
    src: 'images/tryon/ear.jpg',
    width: 900,
    height: 1200,
    /** Centre of the piercing hole (measured: px 452, 731). Normalized so it works at any size. */
    piercing: { x: 0.5022, y: 0.6092 },
    /** Calibration: helix top (y≈87) to lobe bottom (y≈782) on ear.jpg ≈ an average 60 mm ear. */
    earHeightPx: 695,
    earHeightMm: 60,
  },

  /**
   * true  = the carat chosen is per stud.
   * false = the carat is the total weight for the pair (4 ct TW → 2 ct per stud) and the
   *         label shows "TW".
   */
  caratMeansPerStud: true,

  /** Pear direction on the ear. Both are pre-rendered with consistent lighting. */
  pearPoint: 'up' as 'up' | 'down',

  /** The lobe faces the camera with a small yaw; sit the stud on that plane. */
  perspective: { rotateDeg: -2, scaleX: 0.96 },

  /** Soft contact shadow on the skin — light comes from the upper left, so it falls down-right. */
  contactShadow: { color: 'rgba(58, 26, 16, 0.42)', blurMm: 0.55, offsetMm: { x: 0.22, y: 0.32 } },

  /** Tight occlusion right where the prongs and setting meet the skin. */
  ambientOcclusion: { color: 'rgba(52, 22, 14, 0.5)', blurMm: 0.14, offsetMm: { x: 0.05, y: 0.08 } },

  /**
   * Match the photo (warm, low-key; brightest skin luma ≈ 127): applied to the stud only,
   * as cheap fills (no pixel readback). amount 0 = off.
   */
  colorMatch: {
    /** warm the stone/metal toward the photo's colour temperature */
    warm: { color: 'rgb(214, 160, 120)', amount: 0.07 },
    /** pull highlights/contrast toward a mid tone so the stone isn't brighter than the skin */
    flatten: { color: 'rgb(120, 96, 86)', amount: 0.05 },
  },

  /** The photo is soft and grainy; the stud must not be crisper than it. */
  softness: {
    /** css px; uses canvas filter where supported (skipped elsewhere) */
    blurPx: 0.35,
    /** monochrome grain on the stud only (0–1), fixed tile so it never shimmers */
    grain: 0.07,
  },

  metals: [
    { id: 'yg' as StudMetalId, label: 'Yellow gold' },
    { id: 'wg' as StudMetalId, label: 'White gold' },
  ],
}

export const studShapes: StudShape[] = [
  { id: 'round', label: 'Round', mmAt1ct: { length: 6.4, width: 6.4 } },
  { id: 'princess', label: 'Princess', mmAt1ct: { length: 5.5, width: 5.5 } },
  { id: 'cushion', label: 'Cushion', mmAt1ct: { length: 5.8, width: 5.6 } },
  { id: 'radiant', label: 'Radiant', mmAt1ct: { length: 6.5, width: 5.5 } },
  { id: 'oval', label: 'Oval', mmAt1ct: { length: 7.7, width: 5.4 } },
  { id: 'pear', label: 'Pear', mmAt1ct: { length: 8.5, width: 5.5 } },
  { id: 'marquise', label: 'Marquise', mmAt1ct: { length: 10.0, width: 5.0 } },
  { id: 'emerald', label: 'Emerald', mmAt1ct: { length: 7.0, width: 5.2 } },
  { id: 'asscher', label: 'Asscher', mmAt1ct: { length: 5.5, width: 5.5 } },
  { id: 'baguette', label: 'Baguette', mmAt1ct: { length: 8.0, width: 4.0 } },
  { id: 'heart', label: 'Heart', mmAt1ct: { length: 6.5, width: 6.8 } },
  { id: 'trillion', label: 'Trillion', mmAt1ct: { length: 6.6, width: 7.2 } },
  // two 0.5 ct stones per 1 ct on a diagonal; overall piece measured from the sprite
  { id: 'toi-et-moi', label: 'Pear & emerald', mmAt1ct: { length: 11.0, width: 8.9 } },
]

export const caratOptions = [0.5, 0.75, 1, 1.5, 2, 2.5, 3, 3.5, 4] as const

export type StudSprite = { w: number; h: number; post: { x: number; y: number }; pxPerMm: number }

/** Sprite key for a shape (pear has up/down renders). */
export function studSpriteKey(shape: StudShapeId): keyof typeof studSprites {
  if (shape === 'pear') return studTryOnConfig.pearPoint === 'down' ? 'pear-down' : 'pear-up'
  return shape
}

export function studSprite(shape: StudShapeId): StudSprite {
  return studSprites[studSpriteKey(shape)] as StudSprite
}

export function studSpriteSrc(shape: StudShapeId, metal: StudMetalId): string {
  return `images/tryon/studs/${studSpriteKey(shape)}-${metal}.png`
}

/** Carat of ONE stud for the labeled option. */
export function caratPerStud(carat: number): number {
  return studTryOnConfig.caratMeansPerStud ? carat : carat / 2
}

/** Ear-photo pixels per real millimetre. */
export function earPxPerMm(): number {
  return studTryOnConfig.ear.earHeightPx / studTryOnConfig.ear.earHeightMm
}

/** Face-up size (mm) of one stud at the labeled carat. */
export function faceUpMm(shape: StudShape, carat: number) {
  const k = Math.cbrt(caratPerStud(carat))
  return { length: shape.mmAt1ct.length * k, width: shape.mmAt1ct.width * k }
}

export function formatCarat(carat: number): string {
  return `${carat} ct`
}
