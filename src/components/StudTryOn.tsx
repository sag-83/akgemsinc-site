import { useMemo, useState } from 'react'
import { asset } from '../lib/asset'
import {
  caratOptions,
  caratScale,
  formatCarat,
  studShapes,
  type CaratOption,
  type StudShapeId,
} from '../data/studTryOn'

/** Pierce-point anchor on the ear plate (percent of frame). */
const ANCHOR = { left: '61%', top: '58%' }

/** Base width of a 1ct round as % of the preview frame width. */
const BASE_WIDTH_PCT = 11.5

export function StudTryOn() {
  const [shapeId, setShapeId] = useState<StudShapeId>('round')
  const [carat, setCarat] = useState<CaratOption>(1)

  const shape = useMemo(
    () => studShapes.find((item) => item.id === shapeId) ?? studShapes[0],
    [shapeId],
  )

  const studWidthPct = BASE_WIDTH_PCT * caratScale(carat) * shape.widthFactor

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
            <div className="relative overflow-hidden bg-[var(--bg)]">
              <img
                src={asset('images/tryon/ear.jpg')}
                alt="Close-up of an earlobe for stud placement preview"
                width={1280}
                height={720}
                className="aspect-video w-full object-cover"
              />
              <img
                key={`${shape.id}-${carat}`}
                src={asset(`images/tryon/${shape.id}.png`)}
                alt={`${shape.label} stud at ${formatCarat(carat)}`}
                width={512}
                height={512}
                className="pointer-events-none absolute z-10 origin-center transition-[width,transform] duration-500 ease-[var(--ease-out)]"
                style={{
                  left: ANCHOR.left,
                  top: ANCHOR.top,
                  width: `${studWidthPct}%`,
                  height: 'auto',
                  transform: 'translate(-50%, -50%)',
                  filter: 'drop-shadow(0 2px 4px rgba(40, 28, 16, 0.28))',
                }}
              />
            </div>
            <p className="type-small mt-3 m-0 text-[var(--muted)]">
              Preview only — proportions approximate face-up size on a standard lobe.
            </p>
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
