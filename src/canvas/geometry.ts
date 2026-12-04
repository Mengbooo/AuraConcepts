export interface Point { x: number; y: number }

export interface Frame {
  width: number
  height: number
  pixelRatio: number
  cellWidth: number
  cellHeight: number
  camera: Point
  curvature: number
  pullback: number
  hoverCell: Point
  hoverProgress: number
}

export const mod = (value: number, count: number) => ((value % count) + count) % count

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a
}

export function tileStride(count: number) {
  // Prefer a coprime step that also avoids matching either diagonal when possible.
  for (let stride = Math.floor(count / 2); stride > 1; stride--) {
    if (gcd(stride, count) === 1) return stride
  }
  return 1
}

export function screenToWorld(point: Point, frame: Frame): Point {
  const x = point.x - frame.width / 2
  const y = point.y - frame.height / 2
  const lensScale = 2 / Math.max(frame.width, frame.height)
  const bend = (1 + frame.curvature * (x * x + y * y) * lensScale ** 2) * frame.pullback
  return {
    x: frame.camera.x + x * bend / frame.cellWidth,
    y: frame.camera.y + y * bend / frame.cellHeight,
  }
}
