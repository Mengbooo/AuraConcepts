import type { Concept } from '../data/concepts'
import { CARD_HEIGHT, CARD_WIDTH, drawCard } from './cardTexture'
import { mod, type Frame } from './geometry'
import { fragmentShader, vertexShader } from './shaders'

export interface Renderer {
  draw: (frame: Frame) => void
  refresh: () => void
  dispose: () => void
}

export function createWebGL(canvas: HTMLCanvasElement, concepts: Concept[], stride: number): Renderer | undefined {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false })
  if (!gl || gl.isContextLost() || concepts.length > gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS)) return
  const program = gl.createProgram()
  const texture = gl.createTexture()
  if (!program || !texture) {
    gl.deleteProgram(program)
    gl.deleteTexture(texture)
    return
  }

  function compile(type: number, source: string) {
    const shader = gl!.createShader(type)
    if (!shader) throw new Error('Unable to allocate shader')
    gl!.shaderSource(shader, source)
    gl!.compileShader(shader)
    if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) {
      const message = gl!.getShaderInfoLog(shader)
      gl!.deleteShader(shader)
      throw new Error(message ?? 'Unable to compile shader')
    }
    gl!.attachShader(program!, shader)
    gl!.deleteShader(shader)
  }

  try {
    compile(gl.VERTEX_SHADER, vertexShader)
    compile(gl.FRAGMENT_SHADER, fragmentShader)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? 'Unable to link canvas shaders')
    }

    gl.useProgram(program)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture)
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1 + Math.floor(Math.log2(CARD_WIDTH)), gl.RGBA8, CARD_WIDTH, CARD_HEIGHT, concepts.length)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic')
    if (anisotropy) {
      gl.texParameterf(gl.TEXTURE_2D_ARRAY, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
        Math.min(8, gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
    }

    const location = (name: string) => gl.getUniformLocation(program, name)
    const viewport = location('uViewport'), cellSize = location('uCellSize'), camera = location('uCamera')
    const curvature = location('uCurvature'), pullback = location('uPullback')
    const hoverCell = location('uHoverCell'), hoverProgress = location('uHoverProgress')
    gl.uniform1i(location('uCards'), 0)
    gl.uniform1i(location('uCount'), concepts.length)
    gl.uniform1i(location('uStride'), stride)

    const refresh = () => {
      const card = document.createElement('canvas')
      concepts.forEach((concept, layer) => {
        drawCard(card, concept)
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, CARD_WIDTH, CARD_HEIGHT, 1, gl.RGBA, gl.UNSIGNED_BYTE, card)
      })
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
    }
    refresh()
    if (gl.getError() !== gl.NO_ERROR) throw new Error('Unable to upload card textures')

    return {
      refresh,
      draw(frame) {
        gl.viewport(0, 0, canvas.width, canvas.height)
        gl.uniform2f(viewport, frame.width, frame.height)
        gl.uniform2f(cellSize, frame.cellWidth, frame.cellHeight)
        gl.uniform2f(camera, frame.camera.x, frame.camera.y)
        gl.uniform1f(curvature, frame.curvature)
        gl.uniform1f(pullback, frame.pullback)
        gl.uniform2i(hoverCell, frame.hoverCell.x, frame.hoverCell.y)
        gl.uniform1f(hoverProgress, frame.hoverProgress)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      },
      dispose() {
        gl.deleteTexture(texture)
        gl.deleteProgram(program)
      },
    }
  } catch (error) {
    gl.deleteTexture(texture)
    gl.deleteProgram(program)
    console.warn('AuraConcepts is using the 2D canvas fallback.', error)
  }
}

export function createFallback(canvas: HTMLCanvasElement, concepts: Concept[], stride: number): Renderer {
  const ctx = canvas.getContext('2d')!
  const cards = new Map<number, HTMLCanvasElement>()
  return {
    refresh: () => cards.clear(),
    dispose: () => cards.clear(),
    draw(frame) {
      const { width, height, pixelRatio, camera, pullback, hoverCell, hoverProgress } = frame
      const w = frame.cellWidth / pullback, h = frame.cellHeight / pullback
      const originX = width / 2 - camera.x * w, originY = height / 2 - camera.y * h
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, width, height)
      for (let row = Math.floor(-originY / h); row < (height - originY) / h; row++) {
        for (let col = Math.floor(-originX / w); col < (width - originX) / w; col++) {
          const index = mod(col + row * stride, concepts.length)
          let card = cards.get(index)
          if (!card) {
            card = document.createElement('canvas')
            drawCard(card, concepts[index])
            cards.set(index, card)
            if (cards.size > 48) cards.delete(cards.keys().next().value!)
          }
          const x = originX + col * w, y = originY + row * h
          const hover = col === hoverCell.x && row === hoverCell.y ? hoverProgress : 0
          const inset = (1 - 1 / (1 + 0.03 * hover)) / 2
          if (hover > 0) ctx.filter = `brightness(${1 + 0.08 * hover})`
          ctx.drawImage(card, CARD_WIDTH * inset, CARD_HEIGHT * inset,
            CARD_WIDTH * (1 - 2 * inset), CARD_HEIGHT * (1 - 2 * inset), x, y, w, h)
          if (hover > 0) ctx.filter = 'none'
        }
      }
      ctx.save()
      ctx.translate(width / 2, height / 2)
      ctx.scale(width / 2, height / 2)
      const shade = ctx.createRadialGradient(0, 0, 0.46, 0, 0, 1.3)
      shade.addColorStop(0, '#0000')
      shade.addColorStop(1, '#000')
      ctx.fillStyle = shade
      ctx.fillRect(-1, -1, 2, 2)
      ctx.restore()
    },
  }
}
