export const vertexShader = `#version 300 es
out vec2 vScreen;

void main() {
  vec2 position = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vScreen = vec2(position.x, 1.0 - position.y);
  gl_Position = vec4(position * 2.0 - 1.0, 0.0, 1.0);
}
`

export const fragmentShader = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;

in vec2 vScreen;
out vec4 color;
uniform sampler2DArray uCards;
uniform vec2 uViewport;
uniform vec2 uCellSize;
uniform vec2 uCamera;
uniform float uCurvature;
uniform float uPullback;
uniform int uCount;
uniform int uStride;
uniform ivec2 uHoverCell;
uniform float uHoverProgress;

void main() {
  vec2 offset = (vScreen - 0.5) * uViewport;
  vec2 lens = 2.0 * offset / max(uViewport.x, uViewport.y);
  float bend = (1.0 + uCurvature * dot(lens, lens)) * uPullback;
  vec2 world = uCamera + offset * bend / uCellSize;
  ivec2 cell = ivec2(floor(world));
  int tile = (cell.x + cell.y * uStride) % uCount;
  if (tile < 0) tile += uCount;

  vec2 local = fract(world);
  float hover = cell == uHoverCell ? uHoverProgress : 0.0;
  float zoom = 1.0 + 0.03 * hover;
  vec2 uv = (local - 0.5) / zoom + 0.5;
  vec3 ink = textureGrad(uCards, vec3(uv, float(tile)), dFdx(world) / zoom, dFdy(world) / zoom).rgb;

  ink *= 1.0 + 0.08 * hover;

  vec2 frame = (vScreen - 0.5) * 2.0;
  float perimeter = length(frame * vec2(0.84, 0.94));
  float vignette = 1.0 - smoothstep(0.43, 1.20, perimeter) * 0.97;
  color = vec4(ink * vignette, 1.0);
}
`
