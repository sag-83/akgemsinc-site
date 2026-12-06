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

export type StudShape = {
  id: StudShapeId
  label: string
  /** Relative width vs round at same carat (toi et moi sits wider). */
  widthFactor: number
}

/** Approximate face-up diameter scale vs 1ct round (∛carat). */
export const caratOptions = [0.5, 0.75, 1, 1.5, 2, 2.5, 3, 3.5, 4] as const

export type CaratOption = (typeof caratOptions)[number]

export const studShapes: StudShape[] = [
  { id: 'round', label: 'Round', widthFactor: 1 },
  { id: 'princess', label: 'Princess', widthFactor: 0.95 },
  { id: 'cushion', label: 'Cushion', widthFactor: 0.98 },
  { id: 'radiant', label: 'Radiant', widthFactor: 0.96 },
  { id: 'oval', label: 'Oval', widthFactor: 1.05 },
  { id: 'pear', label: 'Pear', widthFactor: 1.12 },
  { id: 'marquise', label: 'Marquise', widthFactor: 1.2 },
  { id: 'emerald', label: 'Emerald', widthFactor: 1.08 },
  { id: 'asscher', label: 'Asscher', widthFactor: 0.92 },
  { id: 'baguette', label: 'Baguette', widthFactor: 0.72 },
  { id: 'heart', label: 'Heart', widthFactor: 1 },
  { id: 'trillion', label: 'Trillion', widthFactor: 1.02 },
  { id: 'toi-et-moi', label: 'Pear & emerald', widthFactor: 1.55 },
]

export function caratScale(carat: number): number {
  return Math.cbrt(carat)
}

export function formatCarat(carat: number): string {
  return Number.isInteger(carat) ? `${carat} ct` : `${carat} ct`
}
