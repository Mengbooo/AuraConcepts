import type { Concept } from '../data/concepts'

export const CARD_WIDTH = 1024
export const CARD_HEIGHT = 1024
export const CARD_GUTTER = 72
export const CARD_RADIUS = 44
const cardSize = CARD_WIDTH - 2 * CARD_GUTTER
const mono = '"Anonymous Pro", "Courier New", monospace'
const titleFamily = '"Noto Sans SC", "Anonymous Pro", sans-serif'
const pillFamily = '"Anonymous Pro", "Noto Sans SC", sans-serif'

export function drawCard(canvas: HTMLCanvasElement, concept: Concept) {
  canvas.width = CARD_WIDTH
  canvas.height = CARD_HEIGHT
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)

  ctx.fillStyle = concept.color
  ctx.beginPath()
  ctx.roundRect(CARD_GUTTER, CARD_GUTTER, cardSize, cardSize, CARD_RADIUS)
  ctx.fill()

  const titleWidth = 782
  ctx.font = `700 84px ${titleFamily}`
  const measuredWidth = ctx.measureText(concept.zhTitle).width
  if (measuredWidth > titleWidth) {
    ctx.font = `700 ${Math.max(1, Math.floor(84 * titleWidth / measuredWidth))}px ${titleFamily}`
  }
  ctx.fillStyle = '#FFFFFF'
  ctx.textBaseline = 'alphabetic'
  const titleAscent = ctx.measureText(concept.zhTitle).actualBoundingBoxAscent
  ctx.fillText(concept.zhTitle, CARD_GUTTER + 49, CARD_GUTTER + 48 + titleAscent, titleWidth)

  const bottom = CARD_GUTTER + cardSize
  ctx.font = `700 44px ${mono}`
  ctx.fillText(concept.tag, CARD_GUTTER + 49, bottom - 44)

  const pillRight = CARD_GUTTER + cardSize - 16
  const pillHeight = 109
  const padding = 54
  const gap = 18
  ctx.font = `italic 400 42px ${pillFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  concept.domains.forEach((domain, index) => {
    const textWidth = Math.min(ctx.measureText(domain).width, cardSize - 176 - padding * 2)
    const pillWidth = textWidth + padding * 2
    const x = pillRight - pillWidth
    const y = bottom - 23 - pillHeight - (concept.domains.length - 1 - index) * (pillHeight + gap)

    ctx.fillStyle = '#000000'
    ctx.beginPath()
    ctx.roundRect(x, y, pillWidth, pillHeight, pillHeight / 2)
    ctx.fill()
    ctx.fillStyle = '#FFFFFF'
    ctx.fillText(domain, x + pillWidth / 2, y + pillHeight / 2, textWidth)
  })
}
