import type { Concept } from '../data/concepts'
import { CARD_GUTTER, CARD_RADIUS, CARD_WIDTH } from './cardTexture'
import { mod, screenToWorld, tileStride, type Frame, type Point } from './geometry'
import { createFallback, createWebGL } from './renderers'

const noCell = { x: -10000, y: -10000 }
const approaches = (current: number, target: number, rate: number, dt: number) =>
  Math.abs(current - target) < 0.0003 ? target : target + (current - target) * Math.exp(-rate * dt)

const directions: Record<string, Point> = {
  arrowleft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
  arrowright: { x: 1, y: 0 }, d: { x: 1, y: 0 },
  arrowup: { x: 0, y: -1 }, w: { x: 0, y: -1 },
  arrowdown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
}

export function createCanvasEngine(
  canvas: HTMLCanvasElement,
  fallback: HTMLCanvasElement,
  concepts: Concept[],
  onOpen: (concept: Concept) => void,
) {
  const count = concepts.length
  const stride = tileStride(count)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const listeners = new AbortController()
  const { signal } = listeners
  let webgl = createWebGL(canvas, concepts, stride)
  let flat = webgl ? undefined : createFallback(fallback, concepts, stride)
  let active = true
  let ticker = 0
  let lastTick = 0
  let frame: Frame = {
    width: 1, height: 1, pixelRatio: 1, cellWidth: 1, cellHeight: 1,
    camera: { x: 0.5, y: 0.5 }, curvature: 0, pullback: 1,
    hoverCell: noCell, hoverProgress: 0,
  }
  let camera = frame.camera
  let velocity: Point = { x: 0, y: 0 }
  let parallax: Point = { x: 0, y: 0 }
  let pointer: Point | undefined
  let drag: { id: number; start: Point; last: Point; time: number; moved: boolean } | undefined
  let motion = 0
  let wheelTime = -Infinity
  const keys = new Set<string>()

  function requestDraw() {
    if (!ticker && !signal.aborted) ticker = requestAnimationFrame(tick)
  }

  function resize() {
    const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight)
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
    const cellSize = Math.min(Math.max(360, width * 0.28), 480)
    frame = { ...frame, width, height, pixelRatio, cellWidth: cellSize, cellHeight: cellSize }
    for (const element of [canvas, fallback]) {
      const w = Math.round(width * pixelRatio), h = Math.round(height * pixelRatio)
      if (element.width !== w || element.height !== h) {
        element.width = w
        element.height = h
      }
    }
    requestDraw()
  }

  const equal = (a: Point, b: Point) => a.x === b.x && a.y === b.y

  function tick(now: number) {
    ticker = 0
    const dt = lastTick ? Math.min((now - lastTick) / 1000, 0.035) : 1 / 60
    lastTick = now
    const stillWheeling = now - wheelTime < 75
    const previousCamera = camera

    if (!drag && !stillWheeling) {
      let dx = 0, dy = 0
      for (const key of keys) { dx += directions[key].x; dy += directions[key].y }
      const norm = Math.max(1, Math.hypot(dx, dy))
      velocity = {
        x: approaches(velocity.x, dx * 1.8 / norm, 7, dt),
        y: approaches(velocity.y, dy * 1.8 / norm, 7, dt),
      }
      camera = { x: camera.x + velocity.x * dt, y: camera.y + velocity.y * dt }
    }

    const dragSpeed = drag && now - drag.time < 80 ? Math.hypot(velocity.x, velocity.y) : 0
    const speed = Math.max(dragSpeed, stillWheeling ? Math.hypot(velocity.x, velocity.y) : 0,
      Math.hypot(camera.x - previousCamera.x, camera.y - previousCamera.y) / dt)
    motion = approaches(motion, reduced.matches ? 0 : Math.min(1, speed / 6), 8, dt)

    if (!drag && (Math.abs(camera.x) > 512 || Math.abs(camera.y) > 512)) {
      camera = { x: mod(camera.x, count), y: mod(camera.y, count) }
      frame.hoverCell = noCell
    }
    const drift = active && pointer && !drag && !reduced.matches ? (1 - motion) * 0.025 : 0
    const driftX = pointer ? (pointer.x / frame.width - 0.5) * 2 * drift : 0
    const driftY = pointer ? (pointer.y / frame.height - 0.5) * 2 * drift : 0
    parallax = { x: approaches(parallax.x, driftX, 5, dt), y: approaches(parallax.y, driftY, 5, dt) }
    frame.camera = { x: camera.x + parallax.x, y: camera.y + parallax.y }
    frame.curvature = webgl ? 0.21 + motion * 0.09 : 0
    frame.pullback = 1 + motion * 0.115

    const cell = active && pointer && !drag ? cardAt(pointer) : undefined
    if (cell && !equal(cell, frame.hoverCell)) {
      frame.hoverCell = cell
      frame.hoverProgress = 0
    }
    frame.hoverProgress = approaches(frame.hoverProgress, cell ? 1 : 0, 13, dt)
    ;(webgl ?? flat)?.draw(frame)

    if (stillWheeling || keys.size || (!drag && (velocity.x || velocity.y)) || dragSpeed ||
      motion || parallax.x !== driftX || parallax.y !== driftY || frame.hoverProgress !== (cell ? 1 : 0)) {
      requestDraw()
    } else {
      lastTick = 0
    }
  }

  function cardAt(point: Point): Point | undefined {
    const world = screenToWorld(point, frame)
    const cell = { x: Math.floor(world.x), y: Math.floor(world.y) }
    const x = (world.x - cell.x) * CARD_WIDTH
    const y = (world.y - cell.y) * CARD_WIDTH
    const edgeX = Math.min(x, CARD_WIDTH - x) - CARD_GUTTER
    const edgeY = Math.min(y, CARD_WIDTH - y) - CARD_GUTTER
    if (edgeX < 0 || edgeY < 0) return
    const cornerX = Math.max(0, CARD_RADIUS - edgeX)
    const cornerY = Math.max(0, CARD_RADIUS - edgeY)
    if (cornerX * cornerX + cornerY * cornerY <= CARD_RADIUS * CARD_RADIUS) return cell
  }

  const indexAt = (cell: Point) => mod(cell.x + cell.y * stride, count)
  const localPoint = (event: MouseEvent): Point => {
    const rect = canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }
  const stop = () => {
    velocity = { x: 0, y: 0 }
    wheelTime = -Infinity
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (!active || event.button !== 0 || drag) return
    if (event.pointerType !== 'touch') pointer = localPoint(event)
    canvas.setPointerCapture(event.pointerId)
    canvas.focus({ preventScroll: true })
    const point = localPoint(event)
    drag = { id: event.pointerId, start: point, last: point, time: performance.now(), moved: false }
    stop()
    requestDraw()
  }, { signal })

  canvas.addEventListener('pointermove', (event) => {
    if (!active) return
    const point = localPoint(event)
    if (event.pointerType !== 'touch') pointer = point
    if (drag?.id === event.pointerId) {
      if (Math.hypot(point.x - drag.start.x, point.y - drag.start.y) >= 6) drag.moved = true
      if (drag.moved) {
        canvas.classList.add('is-dragging')
        const from = screenToWorld(drag.last, frame), to = screenToWorld(point, frame)
        const dx = from.x - to.x, dy = from.y - to.y
        const now = performance.now()
        const dt = Math.max((now - drag.time) / 1000, 0.008)
        camera = { x: camera.x + dx, y: camera.y + dy }
        velocity = {
          x: Math.max(-12, Math.min(12, velocity.x * 0.48 + dx / dt * 0.52)),
          y: Math.max(-12, Math.min(12, velocity.y * 0.48 + dy / dt * 0.52)),
        }
        drag.last = point
        drag.time = now
      }
    }
    requestDraw()
  }, { signal })

  function finishDrag(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return
    const point = localPoint(event)
    const clicked = active && event.type === 'pointerup' && !drag.moved &&
      Math.hypot(point.x - drag.start.x, point.y - drag.start.y) < 6
    if (!drag.moved || reduced.matches || performance.now() - drag.time > 90 || event.type !== 'pointerup') stop()
    drag = undefined
    canvas.classList.remove('is-dragging')
    const cell = clicked ? cardAt(point) : undefined
    if (cell) onOpen(concepts[indexAt(cell)])
    requestDraw()
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(name, finishDrag, { signal })
  }
  canvas.addEventListener('pointerleave', () => { pointer = undefined; requestDraw() }, { signal })
  canvas.addEventListener('wheel', (event) => {
    if (!active) return
    event.preventDefault()
    if (drag) return
    const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? frame.height : 1
    const dx = event.deltaX * units * 0.85 / frame.cellWidth
    const dy = event.deltaY * units * 0.85 / frame.cellHeight
    camera = { x: camera.x + dx, y: camera.y + dy }
    const speed = (last: number, delta: number) => Math.max(-8, Math.min(8, last * 0.56 + delta * 9))
    velocity = reduced.matches ? { x: 0, y: 0 } : { x: speed(velocity.x, dx), y: speed(velocity.y, dy) }
    wheelTime = performance.now()
    requestDraw()
  }, { passive: false, signal })

  window.addEventListener('keydown', (event) => {
    if (!active || event.metaKey || event.ctrlKey || event.altKey ||
      (event.target instanceof HTMLElement && event.target.matches('input, textarea, select, [contenteditable="true"]'))) return
    const key = event.key.toLowerCase()
    if (key === 'enter' && event.target === canvas) {
      event.preventDefault()
      const cell = cardAt({ x: frame.width / 2, y: frame.height / 2 })
      if (cell) onOpen(concepts[indexAt(cell)])
    }
    if (!Object.hasOwn(directions, key)) return
    event.preventDefault()
    keys.add(key)
    requestDraw()
  }, { signal })
  window.addEventListener('keyup', (event) => { keys.delete(event.key.toLowerCase()); requestDraw() }, { signal })
  window.addEventListener('blur', () => { keys.clear(); pointer = undefined; requestDraw() }, { signal })
  window.addEventListener('resize', resize, { signal })
  reduced.addEventListener('change', requestDraw, { signal })

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    webgl = undefined
    flat ??= createFallback(fallback, concepts, stride)
    canvas.dataset.renderer = '2d'
    requestDraw()
  }, { signal })
  canvas.addEventListener('webglcontextrestored', () => {
    webgl = createWebGL(canvas, concepts, stride)
    if (webgl) {
      flat?.dispose()
      flat = undefined
      canvas.dataset.renderer = 'webgl2'
    }
    requestDraw()
  }, { signal })
  canvas.dataset.renderer = webgl ? 'webgl2' : '2d'

  const titles = concepts.map((concept) => concept.zhTitle).join('')
  const domains = concepts.flatMap((concept) => concept.domains).join('')
  const fonts = document.fonts
  void Promise.allSettled([
    fonts.load('700 44px "Anonymous Pro"'),
    fonts.load('italic 400 42px "Anonymous Pro"'),
    fonts.load('400 42px "Noto Sans SC"', domains),
    fonts.load('700 84px "Noto Sans SC"', titles),
    fonts.ready,
  ]).then(() => {
    if (signal.aborted) return
    const renderer = webgl ?? flat
    renderer?.refresh()
    requestDraw()
  })

  resize()
  return {
    setActive(value: boolean) {
      active = value
      if (!value) {
        stop()
        keys.clear()
        pointer = undefined
      }
      requestDraw()
    },
    dispose() {
      listeners.abort()
      cancelAnimationFrame(ticker)
      webgl?.dispose()
      flat?.dispose()
    },
  }
}
