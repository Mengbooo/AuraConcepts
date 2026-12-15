import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Concept } from '../data/concepts'

interface Props {
  concepts: Concept[]
  onOpen: (concept: Concept) => void
}

const mobileQuery = '(max-width: 768px)'
const desktopHoverQuery = '(min-width: 769px) and (hover: hover)'

export default function ConceptIndex({ concepts, onOpen }: Props) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const spines = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    const scroll = scroller.current!
    const mobile = window.matchMedia(mobileQuery)

    function pan(event: WheelEvent) {
      if (mobile.matches || event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)
        || scroll.scrollWidth <= scroll.clientWidth) return
      event.preventDefault()
      const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scroll.clientWidth : 1
      scroll.scrollLeft += event.deltaY * multiplier
    }

    scroll.addEventListener('wheel', pan, { passive: false })
    return () => scroll.removeEventListener('wheel', pan)
  }, [])

  return (
    <main className="index-accordion" aria-label="Index">
      <div className="index-scroll" ref={scroller}>
        <ol
          className="index-entries"
          role="list"
          onBlur={(event) => {
            if (window.matchMedia(desktopHoverQuery).matches
              && !event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setActiveIndex(null)
            }
          }}
        >
          {concepts.map((concept, index) => {
            const expanded = index === activeIndex
            const panelId = `index-entry-${concept.id}`
            const excerpt = concept.insight || concept.paragraphs[0]

            return (
              <li
                key={concept.id}
                className="index-entry"
                data-expanded={expanded}
                style={{ '--concept-color': concept.color } as CSSProperties}
                onMouseEnter={() => {
                  if (window.matchMedia(desktopHoverQuery).matches) setActiveIndex(index)
                }}
                onMouseLeave={() => {
                  if (window.matchMedia(desktopHoverQuery).matches) {
                    setActiveIndex((current) => (current === index ? null : current))
                  }
                }}
                onTransitionEnd={(event) => {
                  if (!expanded || !event.currentTarget.contains(document.activeElement)) return
                  if (event.propertyName !== 'flex-basis' && event.propertyName !== 'grid-template-rows') return
                  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
                  event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reducedMotion ? 'instant' : 'smooth' })
                }}
              >
                <button
                  ref={(element) => { spines.current[index] = element }}
                  type="button"
                  className="index-spine"
                  aria-controls={panelId}
                  aria-expanded={expanded}
                  aria-haspopup="dialog"
                  onFocus={(event) => {
                    const keyboard = event.currentTarget.matches(':focus-visible')
                    if (keyboard || !window.matchMedia(mobileQuery).matches) setActiveIndex(index)
                    if (keyboard) event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                    event.preventDefault()
                    const next = index + (event.key === 'ArrowRight' ? 1 : -1)
                    spines.current[next]?.focus({ preventScroll: true })
                  }}
                  onClick={(event) => {
                    if (!expanded && event.detail !== 0 && window.matchMedia(mobileQuery).matches) {
                      setActiveIndex(index)
                    } else {
                      onOpen(concept)
                    }
                  }}
                >
                  <span className="index-spine-labels">
                    <span className="index-spine-title"><span className="index-spine-number">{concept.tag}</span>{concept.zhTitle}</span>
                    <time className="index-spine-date" dateTime={concept.date} aria-hidden={!expanded}>{concept.displayDate}</time>
                  </span>
                </button>
                <div className="index-reveal" id={panelId} inert={!expanded}>
                  <div className="index-reveal-clip">
                    <button
                      type="button"
                      className="index-card"
                      style={{ backgroundColor: concept.color }}
                      tabIndex={-1}
                      aria-label={`Read entry ${concept.tag} ${concept.zhTitle}`}
                      aria-haspopup="dialog"
                      onClick={() => onOpen(concept)}
                    >
                      <span className="index-card-heading">
                        <span className="index-card-title">{concept.zhTitle}</span>
                        {concept.enTitle && <span className="index-card-translation" lang="en">{concept.enTitle}</span>}
                      </span>
                      <span className="index-card-summary">
                        {excerpt && (
                          <>
                            <span className="index-card-summary-label">{concept.insight ? '跨界启发' : '概念摘要'}</span>
                            <span className="index-card-excerpt">{excerpt}</span>
                          </>
                        )}
                      </span>
                      <span className="index-card-footer">
                        <span className="index-card-action">
                          <span className="index-card-number">{concept.tag}</span>
                          <span className="index-card-cue" lang="en">Read entry <span aria-hidden="true">↗</span></span>
                        </span>
                        <span className="index-card-domains">
                          {concept.domains.map((domain) => <span key={domain}>{domain}</span>)}
                        </span>
                      </span>
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </main>
  )
}
