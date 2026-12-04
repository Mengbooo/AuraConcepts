import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import logo from '../../assets/logo-mark.svg'

export type View = 'home' | 'index'

interface Props {
  view: View
  onNavigate: (view: View) => void
}

const hoverQuery = '(hover: hover) and (pointer: fine)'
const links: { view: View; label: string }[] = [
  { view: 'home', label: 'Home' },
  { view: 'index', label: 'Index' },
]

export default function Navigation({ view, onNavigate }: Props) {
  const header = useRef<HTMLElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const group = useRef<HTMLDivElement>(null)
  const shell = useRef<SVGSVGElement>(null)
  const path = useRef<SVGPathElement>(null)
  const [pointerInside, setPointerInside] = useState(false)
  const [explicitOpen, setExplicitOpen] = useState(false)
  const open = explicitOpen || pointerInside

  useLayoutEffect(() => {
    const nav = header.current!
    const svg = shell.current!
    const shape = path.current!

    function drawShell() {
      const width = nav.getBoundingClientRect().width
      const styles = getComputedStyle(nav)
      const number = (name: string) => parseFloat(styles.getPropertyValue(name))
      const inset = number('--edge')
      const height = number('--nav-bar-height')
      const join = number('--nav-join-radius')
      const control = join * (1 - .552284749831)
      const right = Math.max(0, Math.min(number('--nav-curve'), width - inset - number('--nav-logo-clearance')))
      const p = (n: number) => Number(n.toFixed(3))
      svg.setAttribute('viewBox', `0 0 ${p(width)} ${p(height)}`)
      shape.setAttribute('d', `M0 0 V${p(height + join)} H${p(inset)} C${p(inset)} ${p(height + control)} ${p(inset + control)} ${p(height)} ${p(inset + join)} ${p(height)} H${p(width - right)} C${p(width - right * 37 / 87)} ${p(height)} ${p(width - right * 45.98 / 87)} 0 ${p(width)} 0 Z`)
    }

    const resize = new ResizeObserver(drawShell)
    resize.observe(nav)
    drawShell()
    return () => resize.disconnect()
  }, [])

  const close = useCallback(() => {
    if (group.current?.contains(document.activeElement)) button.current?.focus()
    setPointerInside(false)
    setExplicitOpen(false)
  }, [])

  useEffect(() => {
    const hover = window.matchMedia(hoverQuery)
    const onEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') close() }
    hover.addEventListener('change', close)
    document.addEventListener('keydown', onEscape)
    return () => {
      hover.removeEventListener('change', close)
      document.removeEventListener('keydown', onEscape)
    }
  }, [close])

  return (
    <header
      ref={header}
      className={open ? 'navigation is-open' : 'navigation'}
      onPointerEnter={() => { if (window.matchMedia(hoverQuery).matches) setPointerInside(true) }}
      onPointerLeave={() => setPointerInside(false)}
      onBlur={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
          setExplicitOpen(false)
        }
      }}
    >
      <svg ref={shell} className="nav-shape" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path ref={path} />
      </svg>
      <nav aria-label="Main navigation">
        <button
          ref={button}
          className="monogram"
          type="button"
          aria-label={open ? 'AuraConcepts: Close navigation' : 'AuraConcepts: Open navigation'}
          aria-expanded={open}
          aria-controls="nav-links"
          onClick={(event) => {
            if (event.detail === 0 || !window.matchMedia(hoverQuery).matches) {
              setExplicitOpen((previous) => !previous)
            }
          }}
        >
          <img src={logo} alt="" width="24" height="24" />
          <span>AuraConcepts</span>
        </button>
        <div ref={group} className="nav-group" id="nav-links" inert={!open}>
          {links.map(({ view: destination, label }) => (
            <button
              key={destination}
              type="button"
              aria-current={view === destination ? 'page' : undefined}
              onClick={() => { close(); onNavigate(destination) }}
            >
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>
    </header>
  )
}
