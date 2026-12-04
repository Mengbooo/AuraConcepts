import { useEffect, useLayoutEffect, useRef } from 'react'
import { createCanvasEngine } from '../canvas/engine'
import type { Concept } from '../data/concepts'

interface Props {
  concepts: Concept[]
  active: boolean
  visible: boolean
  onOpen: (concept: Concept) => void
}

export default function Canvas({ concepts, active, visible, onOpen }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const fallback = useRef<HTMLCanvasElement>(null)
  const engine = useRef<ReturnType<typeof createCanvasEngine> | undefined>(undefined)

  useEffect(() => {
    if (!concepts.length) return
    const instance = createCanvasEngine(canvas.current!, fallback.current!, concepts, onOpen)
    engine.current = instance
    return () => { instance.dispose(); engine.current = undefined }
  }, [concepts, onOpen])

  useLayoutEffect(() => {
    engine.current?.setActive(active)
  }, [active])

  return (
    <div className="canvas-stage" data-visible={visible} inert={!visible}>
      <canvas
        className="concept-canvas"
        ref={canvas}
        tabIndex={0}
        aria-label="Concept canvas. Pan with arrow keys or WASD. Press Enter to read the card at the center."
      />
      <canvas className="fallback-canvas" ref={fallback} aria-hidden="true" />
    </div>
  )
}
