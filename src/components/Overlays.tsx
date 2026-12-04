import { useLayoutEffect, useRef, type KeyboardEventHandler, type ReactNode } from 'react'
import arrowLeft from '../../assets/arrow-left.svg'
import arrowRight from '../../assets/arrow-right.svg'
import type { Concept } from '../data/concepts'

function Dialog({ children, onDismiss, onKeyDown }: {
  children: ReactNode
  onDismiss: () => void
  onKeyDown: KeyboardEventHandler<HTMLDialogElement>
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = ref.current!
    const focused = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (focused instanceof HTMLElement && focused.isConnected) focused.focus({ preventScroll: true })
    }
  }, [])

  return (
    <dialog
      className="overlay reader"
      ref={ref}
      aria-labelledby="overlay-heading"
      onKeyDown={onKeyDown}
      onCancel={(event) => { event.preventDefault(); onDismiss() }}
      onClick={(event) => { if (event.target === event.currentTarget) onDismiss() }}
    >
      <div className="overlay-sheet">
        <button type="button" autoFocus className="close-button" aria-label="Close dialog" onClick={onDismiss}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round">
            <path d="m6 6 12 12 M18 6 6 18" />
          </svg>
        </button>
        {children}
      </div>
    </dialog>
  )
}

const inlineToken = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g

function inline(source: string) {
  return source.split(inlineToken).map((part, key) => {
    if (key % 2 === 0) return part
    if (part.startsWith('`')) return <code key={key}>{part.slice(1, -1)}</code>
    if (part.startsWith('**')) return <strong key={key}>{part.slice(2, -2)}</strong>
    if (part.startsWith('*')) return <em key={key}>{part.slice(1, -1)}</em>
    const separator = part.lastIndexOf('](')
    return <a key={key} href={part.slice(separator + 2, -1)}>{part.slice(1, separator)}</a>
  })
}

export function Reader({ concept, count, onNavigate, onDismiss }: {
  concept: Concept; count: number; onNavigate: (id: number) => void; onDismiss: () => void
}) {
  const scroll = useRef<HTMLDivElement>(null)
  const previousButton = useRef<HTMLButtonElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => { scroll.current?.scrollTo(0, 0) }, [concept.id])

  function navigate(id: number) {
    if (id < 1 || id > count) return
    if (id === 1 && document.activeElement === previousButton.current) {
      nextButton.current?.focus({ preventScroll: true })
    } else if (id === count && document.activeElement === nextButton.current) {
      previousButton.current?.focus({ preventScroll: true })
    }
    onNavigate(id)
  }

  const handleKeyDown: KeyboardEventHandler<HTMLDialogElement> = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    navigate(concept.id + (event.key === 'ArrowLeft' ? -1 : 1))
  }

  return (
    <Dialog onDismiss={onDismiss} onKeyDown={handleKeyDown}>
      <div className="reader-scroll" ref={scroll}>
        <article>
          <header className="reader-header">
            <span className="reader-number">{concept.tag}</span>
            <h1 id="overlay-heading">{concept.zhTitle}</h1>
            {concept.enTitle && <p className="reader-translation" lang="en">{concept.enTitle}</p>}
          </header>
          <div className="reader-copy">{concept.paragraphs.map((paragraph, index) => <p key={index}>{inline(paragraph)}</p>)}</div>
          {concept.insight && <p className="reader-insight" style={{ backgroundColor: concept.color }}>{inline(concept.insight)}</p>}
        </article>
      </div>
      <footer className="reader-footer">
        <div className="reader-domains">
          {concept.domains.map((domain) => <span key={domain}>{domain}</span>)}
        </div>
        <div className="reader-nav" role="group" aria-label="Adjacent entries">
          <button
            ref={previousButton}
            type="button"
            disabled={concept.id === 1}
            onClick={() => navigate(concept.id - 1)}
            aria-label="Previous entry"
          >
            <img src={arrowLeft} alt="" width="24" height="24" />
          </button>
          <button
            ref={nextButton}
            type="button"
            disabled={concept.id === count}
            onClick={() => navigate(concept.id + 1)}
            aria-label="Next entry"
          >
            <img src={arrowRight} alt="" width="24" height="24" />
          </button>
        </div>
      </footer>
    </Dialog>
  )
}
