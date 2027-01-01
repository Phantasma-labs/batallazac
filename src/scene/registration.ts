import { Float32BufferAttribute, MathUtils, type BufferAttribute, type InterleavedBufferAttribute } from 'three'

// V01 -> V04 in the same 960 x 549 top-down reference frame. Only the
// illustration moves. The simulation, picking and original UVs stay in V01.
export const landmarks = [
  // El Grillo, La Sierpe and the western foothills
  [155, 333, 153, 336], [86, 279, 86, 279], [198, 226, 193, 228],
  [244, 205, 243, 207], [282, 267, 281, 270],
  // Loreto, saddle, La Bufa ridge and observatory crest
  [485, 219, 486, 220], [612, 201, 613, 205], [701, 261, 703, 264],
  [763, 239, 757, 243], [736, 235, 736, 233],
  // City boundary, plaza and approach road junctions
  [405, 319, 405, 320], [309, 317, 308, 319], [495, 257, 495, 260],
  [328, 355, 330, 357], [291, 366, 290, 373], [400, 359, 401, 362],
  [478, 335, 479, 341], [533, 270, 531, 274], [583, 232, 583, 236],
  // Northern passes and southern ridgelines
  [649, 164, 642, 171], [704, 362, 703, 368], [864, 104, 858, 106],
  [643, 79, 641, 79], [791, 469, 791, 470], [266, 18, 266, 18],
  [410, 107, 410, 107], [813, 324, 813, 325], [233, 461, 232, 466],
  [238, 425, 238, 426], [531, 393, 529, 396],
] as const

/** Interpolate local offsets once per vertex. Taper to zero along the
 * decorative border so the frame stays straight and the UVs stay in range. */
export function illustratedUVs(uv: BufferAttribute | InterleavedBufferAttribute) {
  const mapped = new Float32BufferAttribute(new Float32Array(uv.count * 2), 2)
  for (let i = 0; i < uv.count; i++) {
    const x = uv.getX(i) * 960, y = uv.getY(i) * 549
    let dx = 0, dy = 0, total = 0
    for (let j = 0; j < landmarks.length; j++) {
      const point = landmarks[j]
      const d2 = (x - point[0]) ** 2 + (y - point[1]) ** 2
      const w = 1 / Math.max(1, d2 * d2)
      dx += (point[2] - point[0]) * w
      dy += (point[3] - point[1]) * w
      total += w
    }
    const scale = MathUtils.smoothstep(Math.min(x, 960 - x, y, 549 - y), 0, 42) / total
    mapped.setXY(i, (x + dx * scale) / 960, (y + dy * scale) / 549)
  }
  return mapped
}
