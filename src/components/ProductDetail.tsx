import { useEffect, useId, useRef, useState } from 'react'
import type { CatalogPiece } from '../data/catalog'
import { productLines } from '../data/catalog'
import { contact } from '../data/contact'
import { asset } from '../lib/asset'

type ProductDetailProps = {
  piece: CatalogPiece
  onClose: () => void
}

export function ProductDetail({ piece, onClose }: ProductDetailProps) {
  const titleId = useId()
  const [shotIndex, setShotIndex] = useState(0)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([])
  const scrollingFromThumb = useRef(false)
  const shots = piece.shots.length > 0 ? piece.shots : [{ src: piece.image, alt: piece.alt, label: 'Cover' }]
  const lineName = productLines.find((line) => line.id === piece.line)?.name

  useEffect(() => {
    setShotIndex(0)
    const node = scrollerRef.current
    if (node) node.scrollTo({ left: 0, behavior: 'instant' in node ? 'instant' : 'auto' })
  }, [piece.id])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowRight') goTo((shotIndex + 1) % shots.length)
      if (event.key === 'ArrowLeft') goTo((shotIndex - 1 + shots.length) % shots.length)
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose, shots.length, shotIndex])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return

    const onScroll = () => {
      if (scrollingFromThumb.current) return
      const width = scroller.clientWidth
      if (width < 1) return
      const next = Math.round(scroller.scrollLeft / width)
      const clamped = Math.max(0, Math.min(shots.length - 1, next))
      setShotIndex((current) => (current === clamped ? current : clamped))
    }

    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => scroller.removeEventListener('scroll', onScroll)
  }, [shots.length])

  useEffect(() => {
    thumbRefs.current[shotIndex]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'nearest',
      block: 'nearest',
    })
  }, [shotIndex])

  const goTo = (index: number) => {
    const scroller = scrollerRef.current
    setShotIndex(index)
    if (!scroller) return
    scrollingFromThumb.current = true
    scroller.scrollTo({
      left: index * scroller.clientWidth,
      behavior: 'smooth',
    })
    window.setTimeout(() => {
      scrollingFromThumb.current = false
    }, 420)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[color-mix(in_srgb,var(--ink)_45%,transparent)] p-0 sm:items-center sm:p-6"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[min(94vh,56rem)] w-full max-w-5xl flex-col overflow-hidden bg-[var(--bg)] shadow-[0_24px_80px_color-mix(in_srgb,var(--ink)_28%,transparent)] sm:rounded-sm"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-[var(--page)] py-4 sm:px-8">
          <div>
            <p className="type-small m-0 text-[var(--muted)]">{lineName}</p>
            <h3 id={titleId} className="type-lead m-0 mt-1 font-medium tracking-[-0.01em]">
              {piece.title}
            </h3>
          </div>
          <button type="button" className="btn btn-ghost min-h-11 px-4" onClick={onClose} aria-label="Close">
            Close
          </button>
        </div>

        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[minmax(0,1.35fr)_minmax(16rem,0.85fr)]">
          <div className="bg-[var(--bg-deep)]">
            <div
              ref={scrollerRef}
              className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              aria-label={`${piece.title} photos`}
            >
              {shots.map((item) => (
                <img
                  key={`${item.src}-${item.label}`}
                  src={asset(item.src)}
                  alt={item.alt}
                  width={1600}
                  height={900}
                  draggable={false}
                  className="aspect-[16/10] w-full shrink-0 snap-center object-cover"
                />
              ))}
            </div>

            {shots.length > 1 ? (
              <div className="flex gap-2 overflow-x-auto px-4 py-4 sm:px-6">
                {shots.map((item, index) => (
                  <button
                    key={`${item.src}-${item.label}`}
                    ref={(node) => {
                      thumbRefs.current[index] = node
                    }}
                    type="button"
                    onClick={() => goTo(index)}
                    className={`w-24 shrink-0 text-left transition-opacity ${
                      index === shotIndex ? 'opacity-100' : 'opacity-55 hover:opacity-85'
                    }`}
                    aria-label={`Show ${item.label}`}
                    aria-current={index === shotIndex ? true : undefined}
                  >
                    <div
                      className={`overflow-hidden border ${
                        index === shotIndex ? 'border-[var(--accent)]' : 'border-[var(--line)]'
                      }`}
                    >
                      <img
                        src={asset(item.src)}
                        alt=""
                        width={200}
                        height={120}
                        className="aspect-[16/10] w-full object-cover"
                      />
                    </div>
                    <span className="type-small mt-2 block text-[var(--muted)]">{item.label}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <aside className="flex flex-col gap-6 border-t border-[var(--line)] px-[var(--page)] py-6 sm:px-8 lg:border-t-0 lg:border-l">
            <div>{piece.blurb ? <p className="type-body m-0 text-[var(--muted)]">{piece.blurb}</p> : null}</div>

            <div className="mt-auto flex flex-col gap-3">
              <a
                className="btn btn-solid min-h-11 justify-center px-5"
                href={`mailto:${contact.email}?subject=${encodeURIComponent(`Inquiry: ${piece.title}`)}`}
              >
                Inquire about this piece
              </a>
              <a className="btn btn-ghost min-h-11 justify-center px-5" href={`tel:${contact.phoneTel}`}>
                Call {contact.phoneDisplay}
              </a>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
