import { useEffect, useMemo, useRef, useState } from 'react'
import {
  catalogPieces,
  featuredPieceIds,
  productLines,
  type CatalogPiece,
  type ProductLineId,
} from '../data/catalog'
import { asset } from '../lib/asset'
import { ProductDetail } from './ProductDetail'

type GalleryProps = {
  active: ProductLineId | 'all'
}

export function Gallery({ active }: GalleryProps) {
  const pieces = useMemo(() => {
    if (active === 'all') {
      const byId = new Map(catalogPieces.map((piece) => [piece.id, piece]))
      return featuredPieceIds.map((id) => byId.get(id)).filter((piece): piece is CatalogPiece => Boolean(piece))
    }
    return catalogPieces.filter((piece) => piece.line === active)
  }, [active])

  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<CatalogPiece | null>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setIndex(0)
    setSelected(null)
  }, [active])

  useEffect(() => {
    const node = scrollerRef.current?.querySelector<HTMLElement>(`[data-slide="${index}"]`)
    node?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [index])

  const current = pieces[Math.min(index, Math.max(pieces.length - 1, 0))]
  const lineName = productLines.find((line) => line.id === active)?.name
  const heading = active === 'all' ? 'Featured' : lineName ?? 'Catalog'
  const subcopy =
    active === 'all'
      ? 'A short selection of signature pieces. Open a product line above for the full book.'
      : `Full ${lineName?.toLowerCase() ?? 'line'} catalog.`

  return (
    <section id="catalog" className="bg-[var(--bg)] py-[clamp(4.5rem,9vw,7.5rem)]">
      <div className="shell mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="type-head m-0">{heading}</h2>
          <p className="type-body mt-4 m-0 max-w-lg text-[var(--muted)]">{subcopy}</p>
          {active === 'earrings' ? (
            <a
              href="#stud-try-on"
              className="type-small mt-4 inline-flex font-medium tracking-[0.06em] uppercase text-[var(--accent)] transition-opacity hover:opacity-80"
            >
              Try stud placement ↓
            </a>
          ) : null}
          {active === 'necklaces' ? (
            <a
              href="#diamonds-by-the-yard"
              className="type-small mt-4 inline-flex font-medium tracking-[0.06em] uppercase text-[var(--accent)] transition-opacity hover:opacity-80"
            >
              Diamonds by the Yard ↓
            </a>
          ) : null}
        </div>
        {pieces.length > 1 ? (
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-ghost min-h-11 px-4"
              onClick={() => setIndex((value) => (value - 1 + pieces.length) % pieces.length)}
              aria-label="Previous piece"
            >
              Prev
            </button>
            <button
              type="button"
              className="btn btn-ghost min-h-11 px-4"
              onClick={() => setIndex((value) => (value + 1) % pieces.length)}
              aria-label="Next piece"
            >
              Next
            </button>
          </div>
        ) : null}
      </div>

      {pieces.length === 0 ? (
        <div className="shell">
          <p className="type-lead m-0 text-[var(--muted)]">Contact us for availability in this line.</p>
        </div>
      ) : (
        <>
          <div
            ref={scrollerRef}
            className="flex snap-x snap-mandatory gap-5 overflow-x-auto px-[var(--page)] pb-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {pieces.map((piece, i) => (
              <button
                key={piece.id}
                type="button"
                data-slide={i}
                onClick={() => {
                  setIndex(i)
                  setSelected(piece)
                }}
                className={`w-[min(78vw,28rem)] shrink-0 snap-center text-left transition-opacity ${
                  i === index ? 'opacity-100' : 'opacity-55 hover:opacity-85'
                }`}
              >
                <div className="overflow-hidden bg-[var(--bg-deep)]">
                  <img
                    src={asset(piece.image)}
                    alt={piece.alt}
                    width={900}
                    height={1125}
                    loading="lazy"
                    className={`aspect-[4/5] w-full transition-transform duration-500 ease-[var(--ease-out)] hover:scale-[1.015] ${
                      piece.line === 'earrings' ? 'object-contain' : 'object-cover'
                    }`}
                  />
                </div>
                <div className="mt-4 flex items-baseline justify-between gap-4">
                  <h3 className="type-lead m-0 font-medium tracking-[-0.01em]">{piece.title}</h3>
                  <span className="type-small text-[var(--muted)]">
                    {productLines.find((line) => line.id === piece.line)?.name}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {current?.blurb ? (
            <div className="shell mt-8">
              <p className="type-small m-0 max-w-2xl text-[var(--muted)]">{current.blurb}</p>
            </div>
          ) : null}
        </>
      )}

      {selected ? <ProductDetail piece={selected} onClose={() => setSelected(null)} /> : null}
    </section>
  )
}
