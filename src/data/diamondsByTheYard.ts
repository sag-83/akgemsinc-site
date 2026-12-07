import { dbtyCenterSprites } from './dbtyCenters.generated'

/**
 * Diamonds by the Yard — every tunable lives here.
 *
 * Coordinates marked "frame px" are pixels on the FINAL bust frame at 900 × 1200
 * (public/images/dbty/turn/frame_039.webp). Turn on the dev debug toggle (or open the
 * page with ?dbty=debug) to see them drawn over the bust; hover the canvas to read
 * frame-px coordinates.
 */

export type DbtyShapeId = 'round' | 'oval' | 'pear' | 'marquise' | 'emerald'
export type DbtyOrientation = 'ns' | 'ew'
export type Pt = { x: number; y: number }

export type DbtyShape = {
  id: DbtyShapeId
  label: string
  /** Face-up length × width (mm) at 1 ct. Size scales with cbrt(carat). */
  mmAt1ct: { length: number; width: number }
  carats: number[]
  /** Orientations offered. Round has only 'ns' (no choice shown). */
  orientations: DbtyOrientation[]
  defaultOrientation: DbtyOrientation
  /** True when a real photo of this center exists. */
  photographed: boolean
}

export const dbtyConfig = {
  /** Clean one-direction turn, built by scripts/dbty/build_turn.py from the usable source poses. */
  frames: {
    count: 40,
    width: 900,
    height: 1200,
    desktopPattern: 'images/dbty/turn/frame_{i}.webp',
    mobilePattern: 'images/dbty/turn-sm/frame_{i}.webp',
  },

  /**
   * The bust is always framed whole (no zoom, no sideways motion). While the section is
   * pinned, scroll only drives the turn and then fades the necklace + configurator in.
   */
  scroll: {
    /** Extra scroll distance while the section is pinned (vh). Short = a light flick turns it. */
    desktopVh: 120,
    mobileVh: 90,
    /** [0, turnEnd]: the bust turns (one direction only). */
    turnEnd: 0.72,
    /** [turnEnd, settleEnd]: necklace + configurator fade in; the rest is a short hold. */
    settleEnd: 0.9,
    /** GSAP scrub smoothing (s) — how softly the turn catches up to the scroll position. */
    scrub: 1.1,
    /**
     * Lock-in snap target: pausing mid-turn while scrolling DOWN glides on to this progress
     * (finished pose). Scrolling up never snaps, so the whole sequence plays back in reverse.
     */
    lockAt: 0.96,
    /** The necklace settles onto the chest from this many frame px above. */
    settleDropPx: 12,
  },

  /**
   * What the stage fits (frame px). The frames are transparent around the bust, so the
   * stage shows exactly this box, centred. Mobile's stage is short (the controls sit under
   * it), so it frames the bust from the cap to just below the center stone.
   */
  framing: {
    desktop: { x: 0, y: 0, w: 900, h: 1200 },
    mobile: { x: 105, y: 20, w: 730, h: 740 },
  },

  /**
   * Magnifier loupes shown once the necklace locks in: one on the center stone, one on a
   * single station with a little chain. at = lens centre, r = lens radius (frame px),
   * zoom = magnification relative to the bust. Placed in empty space beside the final pose.
   */
  loupes: {
    desktop: [
      { target: 'center' as const, at: { x: 785, y: 690 }, r: 98, zoom: 4.2, label: 'Center stone' },
      { target: 'station' as const, at: { x: 128, y: 735 }, r: 86, zoom: 5.5, label: 'Bezel station', station: 2 },
    ],
    mobile: [
      { target: 'center' as const, at: { x: 748, y: 128 }, r: 78, zoom: 3.6, label: 'Center stone' },
      { target: 'station' as const, at: { x: 196, y: 128 }, r: 70, zoom: 4.6, label: 'Station', station: 0 },
    ],
    /** px per frame px for the sharp loupe crops */
    cropScale: 10,
  },

  /** Mobile tap-to-zoom on the bust (after the turn): magnification and the frame-px point to centre. */
  tapZoom: {
    scale: 2.1,
    focus: { x: 440, y: 520 },
    durationMs: 520,
  },

  necklace: {
    /** Calibration: frame px per real mm on the bust (neck ≈ 75 mm wide ≈ 255 px). */
    pxPerMm: 3.4,
    /** Where each strand disappears behind the neck — on the neck silhouette (frame px). */
    neckLeft: { x: 312, y: 216 },
    neckRight: { x: 657, y: 209 },
    /** Bezier control points that shape the drape of each strand (frame px). */
    leftC1: { x: 316, y: 330 },
    leftC2: { x: 350, y: 510 },
    rightC1: { x: 640, y: 310 },
    rightC2: { x: 552, y: 505 },
    /** Hang point: midpoint between the center stone's two jump rings (frame px). */
    hangPoint: { x: 420, y: 578 },
    /** Stations measured along each strand from the center stone's jump ring (mm). */
    stationsMm: [24, 52, 80],
    /** Cable chain link (mm). */
    link: { lengthMm: 2.05, widthMm: 1.5, wireMm: 0.36 },
    /** Small soldered jump ring where the chain meets the center bezel (mm). */
    jumpRing: { outerMm: 1.15, wireMm: 0.36 },
    /**
     * The chest plane is turned from camera: compress horizontally and shear slightly
     * so the stones lie on the chest instead of facing the camera.
     */
    perspective: { scaleX: 0.95, skewYDeg: -3 },
    /**
     * Bezel cups have real depth (see the 3.10 ct photo): the turned chest shows their
     * side wall. centerMm/stationMm = cup depth at 3 ct / for a station; visible = how much
     * of that depth projects toward the camera; dir = which way the wall shows (frame px).
     * gallery = the open band of the center cup (fraction of depth) with gold posts.
     */
    depth: {
      centerMm: 5.0,
      stationMm: 2.0,
      visible: 0.42,
      dir: { x: 0.82, y: 0.58 },
      gallery: [0.28, 0.8] as [number, number],
      colors: {
        rimLight: '#f0cd78',
        rimMid: '#b98a34',
        rimDark: '#7a561c',
        gallery: '#2b1f14',
        post: '#c4963e',
      },
    },
  },

  /** Rendering realism for composited jewelry. */
  render: {
    /** Offscreen jewelry layer resolution relative to frame px. */
    layerScale: { desktop: 2, mobile: 1.25 },
    /** Contact shadow on the linen — light comes from the upper-left in the bust photo. */
    shadow: { color: 'rgba(72, 50, 28, 0.5)', blurMm: 0.9, offsetMm: { x: 0.5, y: 0.75 } },
    /** The center cup stands off the chest, so it casts a longer, softer shadow. */
    pendantShadow: { color: 'rgba(66, 44, 24, 0.42)', blurMm: 1.6, offsetMm: { x: 1.6, y: 2.0 } },
    /** Warm the CG metal/stone toward the photo's white balance (source-atop tint). */
    warmTint: 'rgba(214, 178, 128, 0.07)',
    /** Film grain on jewelry pixels only (0–1). */
    grain: 0.07,
    /** Softness so layers aren't crisper than the photo (frame px). */
    softenPx: 0.3,
    crossfadeMs: 200,
  },

  /** Diamonds by the Yard is made in 14k yellow gold only. */
  metal: {
    label: '14k yellow gold',
    chain: { dark: '#7d5a1c', mid: '#c49a45', light: '#f2d48a', spec: '#fff4cf' },
  },

  /**
   * Optional real photographs of the finished necklace on the bust at the final frame
   * (900 × 1200, same camera as frame_039). Key: `${shape}-${orientation}-${carat}`,
   * e.g. 'round-ns-3'. When present they replace the layered composite.
   */
  fullPhotos: {} as Record<string, string>,

  copy: {
    eyebrow: 'Necklaces',
    title: 'Diamonds by the Yard',
    intro:
      'Six bezel-set stations on a fine cable chain, finished with a bezel-set center stone — choose its shape, orientation, and carat.',
    specs: [
      { label: 'Chain & bezels', value: '14k yellow gold' },
      { label: 'Center stone', value: 'IGI-certified lab-grown diamond' },
    ],
  },
}

export const dbtyShapes: DbtyShape[] = [
  {
    id: 'round',
    label: 'Round',
    mmAt1ct: { length: 6.45, width: 6.45 },
    carats: [1.5, 2, 2.5, 3, 3.5, 4],
    orientations: ['ns'],
    defaultOrientation: 'ns',
    photographed: true,
  },
  {
    id: 'oval',
    label: 'Oval',
    mmAt1ct: { length: 7.63, width: 5.27 },
    carats: [1.5, 2, 2.5, 3, 3.5, 4],
    orientations: ['ns', 'ew'],
    defaultOrientation: 'ns',
    photographed: true,
  },
  {
    id: 'pear',
    label: 'Pear',
    mmAt1ct: { length: 8.74, width: 5.55 },
    carats: [1.5, 2, 2.5, 3, 3.5, 4],
    orientations: ['ns', 'ew'],
    defaultOrientation: 'ew',
    photographed: true,
  },
  {
    id: 'emerald',
    label: 'Emerald',
    mmAt1ct: { length: 6.93, width: 5.13 },
    carats: [1.5, 2, 2.5, 3, 3.5, 4],
    orientations: ['ns', 'ew'],
    defaultOrientation: 'ns',
    photographed: false,
  },
  {
    id: 'marquise',
    label: 'Marquise',
    mmAt1ct: { length: 10.4, width: 5.2 },
    carats: [1.5, 2, 2.5, 3, 3.5, 4],
    orientations: ['ns', 'ew'],
    defaultOrientation: 'ew',
    photographed: false,
  },
]

export const orientationLabels: Record<DbtyOrientation, string> = {
  ns: 'North–South',
  ew: 'East–West',
}

export type CenterSprite = {
  src: string
  w: number
  h: number
  cx: number
  cy: number
  pxPerMm: number
  attach: { left: Pt & { nx: number; ny: number }; right: Pt & { nx: number; ny: number } }
}

/** Center-stone sprite geometry (sprites are drawn at 3 ct proportions). */
export function centerSprite(shape: DbtyShapeId, orientation: DbtyOrientation): CenterSprite {
  const key = `${shape}-${shape === 'round' ? 'ns' : orientation}` as keyof typeof dbtyCenterSprites
  return dbtyCenterSprites[key] as CenterSprite
}

/** Station bezel sprite (generated with the centers: 4.0 mm stone + 0.45 mm rim). */
export function stationSprite(): CenterSprite {
  return dbtyCenterSprites.station as CenterSprite
}

/** Linear scale from the 3 ct sprite to this carat. */
export function centerMmScale(carat: number): number {
  return Math.cbrt(carat / 3)
}

export function faceUpMm(shape: DbtyShape, carat: number) {
  const k = Math.cbrt(carat)
  return { length: shape.mmAt1ct.length * k, width: shape.mmAt1ct.width * k }
}

export function formatCarat(carat: number): string {
  return `${carat} ct`
}

export function formatSelection(shape: DbtyShape, orientation: DbtyOrientation, carat: number): string {
  const parts = [shape.label]
  if (shape.orientations.length > 1) parts.push(orientationLabels[orientation])
  parts.push(formatCarat(carat), dbtyConfig.metal.label)
  return parts.join(' · ')
}

export function fullPhotoKey(shape: DbtyShapeId, orientation: DbtyOrientation, carat: number): string {
  return `${shape}-${orientation}-${carat}`
}

export function frameSrc(i: number, mobile: boolean): string {
  const pattern = mobile ? dbtyConfig.frames.mobilePattern : dbtyConfig.frames.desktopPattern
  return pattern.replace('{i}', String(i).padStart(3, '0'))
}
