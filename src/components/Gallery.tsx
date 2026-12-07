import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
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
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startScroll: number
    moved: boolean
  } | null>(null)
  const suppressClick = useRef(false)

  useEffect(() => {
    setIndex(0)
    setSelected(null)
    const node = scrollerRef.current
    if (node) node.scrollTo({ left: 0, behavior: 'instant' in node ? 'instant' : 'auto' })
  }, [active])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return

    const onScroll = () => {
      if (dragRef.current) return
      const slides = Array.from(scroller.querySelectorAll<HTMLElement>('[data-slide]'))
      if (!slides.length) return
      const mid = scroller.scrollLeft + scroller.clientWidth / 2
      let best = 0
      let bestDist = Number.POSITIVE_INFINITY
      slides.forEach((slide, i) => {
        const center = slide.offsetLeft + slide.offsetWidth / 2
        const dist = Math.abs(center - mid)
        if (dist < bestDist) {
          bestDist = dist
          best = i
        }
      })
      setIndex((current) => (current === best ? current : best))
    }

    // A trackpad swipe is rarely perfectly horizontal. Any gesture with a real sideways
    // component belongs to the carousel: stop it before the page's smooth-scroll (Lenis, on
    // window) sees it, or Lenis cancels the event and the swipe jams — worst when going back.
    const onWheel = (e: WheelEvent) => {
      const ax = Math.abs(e.deltaX)
      const ay = Math.abs(e.deltaY)
      if (ax <= 1) return
      if (ax >= ay) {
        // mostly sideways: the browser scrolls the carousel natively (keeps its momentum)
        e.stopPropagation()
      } else if (e.deltaMode === 0 && document.documentElement.classList.contains('lenis') && !document.documentElement.classList.contains('lenis-stopped')) {
        // mostly vertical but drifting sideways: Lenis keeps the page scroll smooth (and
        // cancels the native event), so move the carousel by the sideways part ourselves
        scroller.scrollLeft += e.deltaX
      }
    }

    scroller.addEventListener('scroll', onScroll, { passive: true })
    scroller.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      scroller.removeEventListener('scroll', onScroll)
      scroller.removeEventListener('wheel', onWheel)
    }
  }, [pieces.length])

  const current = pieces[Math.min(index, Math.max(pieces.length - 1, 0))]
  const lineName = productLines.find((line) => line.id === active)?.name
  const heading = active === 'all' ? 'Featured' : lineName ?? 'Catalog'
  const subcopy =
    active === 'all'
      ? 'A short selection of signature pieces. Open a product line above for the full book.'
      : `Full ${lineName?.toLowerCase() ?? 'line'} catalog.`

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    // Touch and pen already scroll natively; mouse drag is emulated here.
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    const scroller = scrollerRef.current
    if (!scroller) return
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScroll: scroller.scrollLeft,
      moved: false,
    }
    // Don't capture yet: capturing on pointerdown retargets the click to the scroller,
    // so a plain click on a piece would never open it.
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    const scroller = scrollerRef.current
    if (!drag || !scroller || drag.pointerId !== event.pointerId) return
    const delta = event.clientX - drag.startX
    if (!drag.moved) {
      if (Math.abs(delta) <= 6) return
      drag.moved = true
      scroller.setPointerCapture(event.pointerId)
      // snapping fights a live drag in both directions; restore it on release
      scroller.style.scrollSnapType = 'none'
    }
    scroller.scrollLeft = drag.startScroll - delta
  }

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    const scroller = scrollerRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    dragRef.current = null
    if (drag.moved && scroller) {
      // settle on the nearest piece in whichever direction the drag went, then re-enable snap
      const slides = Array.from(scroller.querySelectorAll<HTMLElement>('[data-slide]'))
      const mid = scroller.scrollLeft + scroller.clientWidth / 2
      let target = slides[0]
      let best = Number.POSITIVE_INFINITY
      for (const slide of slides) {
        const d = Math.abs(slide.offsetLeft + slide.offsetWidth / 2 - mid)
        if (d < best) {
          best = d
          target = slide
        }
      }
      if (target) {
        scroller.scrollTo({
          left: target.offsetLeft + target.offsetWidth / 2 - scroller.clientWidth / 2,
          behavior: 'smooth',
        })
      }
      window.setTimeout(() => {
        scroller.style.scrollSnapType = ''
      }, 450)
    }
    if (drag.moved) {
      suppressClick.current = true
      window.setTimeout(() => {
        suppressClick.current = false
      }, 80)
    }
    try {
      scroller?.releasePointerCapture(event.pointerId)
    } catch {
      // ignore
    }
  }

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
      </div>

      {pieces.length === 0 ? (
        <div className="shell">
          <p className="type-lead m-0 text-[var(--muted)]">Contact us for availability in this line.</p>
        </div>
      ) : (
        <>
          <div
            ref={scrollerRef}
            data-lenis-prevent-horizontal
            className="flex cursor-grab gap-5 pointer-coarse:snap-x pointer-coarse:snap-mandatory overflow-x-auto overscroll-x-contain px-[var(--page)] pb-4 active:cursor-grabbing [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            aria-label={`${heading} pieces`}
          >
            {pieces.map((piece, i) => (
              <button
                key={piece.id}
                type="button"
                data-slide={i}
                onClick={() => {
                  if (suppressClick.current) return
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
                    draggable={false}
                    className={`pointer-events-none aspect-[4/5] w-full transition-transform duration-500 ease-[var(--ease-out)] ${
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
