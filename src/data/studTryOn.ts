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
 * Ear-photo coordinates are pixels on public/images/tryon/ear.jpg (1000 × 1000) — the
 * reference photo with its own stud removed (scripts/studs/clean_ear.py).
 * Turn on the dev "Debug anchors" toggle to see the anchor, post and stone box.
 */
export const studTryOnConfig = {
  ear: {
    src: 'images/tryon/ear.jpg',
    width: 1000,
    height: 1000,
    /** Where the photographed stud's post was (px 418.6, 614.6). Normalized so it works at any size. */
    piercing: { x: 0.4186, y: 0.6146 },
    /**
     * Calibration from the photographed stud: a 2.5 ct round (8.69 mm) measuring 77.2 px
     * → 8.89 px/mm (helix top y≈100 to lobe bottom y≈660 = 560 px ≈ 63 mm ear).
     * Must match EAR_PX_PER_MM in scripts/studs/build_studs.py.
     */
    earHeightPx: 560,
    earHeightMm: 63.0,
  },

  /**
   * true  = the carat chosen is per stud.
   * false = the carat is the total weight for the pair (4 ct TW → 2 ct per stud) and the
   *         label shows "TW".
   */
  caratMeansPerStud: true,

  /** Pear direction on the ear. Both are pre-rendered with consistent lighting. */
  pearPoint: 'up' as 'up' | 'down',

  /**
   * The lobe faces the camera square-on (the photographed stud is round, not foreshortened).
   * Round is the photo itself, so any value here also squeezes the real stud.
   */
  perspective: { rotateDeg: 0, scaleX: 1 },

  /**
   * Soft contact shadow on the skin. The photo is lit from the front-left, so the stud's
   * shadow falls down-right; it is what makes the stud stand off the lobe (3D).
   */
  contactShadow: { color: 'rgba(92, 40, 28, 0.38)', blurMm: 0.7, offsetMm: { x: 0.35, y: 0.5 } },

  /** Tight occlusion right where the prongs and setting meet the skin. */
  ambientOcclusion: { color: 'rgba(80, 34, 24, 0.45)', blurMm: 0.18, offsetMm: { x: 0.08, y: 0.12 } },

  /**
   * Extra grading on the stud (cheap fills, no pixel readback). The stones are already
   * matched to the photographed diamond at build time, so this is nearly off. 0 = off.
   */
  colorMatch: {
    /** a breath of the skin's warmth reflected into the metal and stone */
    warm: { color: 'rgb(222, 170, 140)', amount: 0.03 },
    flatten: { color: 'rgb(120, 96, 86)', amount: 0 },
  },

  /** The photo is soft and grainy; the stud must not be crisper than it. */
  softness: {
    /** css px; uses canvas filter where supported (skipped elsewhere). Sprites are pre-softened. */
    blurPx: 0.2,
    /** monochrome grain on the stud only (0–1), fixed tile so it never shimmers */
    grain: 0.05,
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
