import { Color, MathUtils, Vector3 } from 'three'

// Art-directed light across the miniature, not a solar ephemeris.
// X and Z are horizontal offsets per unit of height above the board.
const keys = [
  [10, 0.88, -0.65, '#fff2db', '#d4dfed', 0.90],
  [12, 0.12, -0.32, '#fff9eb', '#e5edfa', 1.02],
  [16, -0.95, -0.83, '#ffe0b4', '#d2def3', 0.97],
  [17, -1.54, -0.98, '#ffd29b', '#c6d9fa', 0.93],
  [19, -2.15, -1.06, '#ffa669', '#a2bdec', 0.48],
] as const

const stops = keys.map(([hour, x, z, sun, sky, exposure]) => ({
  time: hour * 60, direction: new Vector3(x, 1, z), sun: new Color(sun), sky: new Color(sky), exposure,
}))

/** Shared by lights and contact shadows. No allocation or accumulated drift while scrubbing. */
const light = { direction: new Vector3(), sun: new Color(), sky: new Color(), intensity: 0 }
let last = NaN
export function daylight(minutes: number) {
  if (minutes === last) return light
  last = minutes
  let i = 1
  while (i < stops.length - 1 && minutes > stops[i].time) i++
  const a = stops[i - 1], b = stops[i]
  const t = MathUtils.smoothstep(minutes, a.time, b.time)
  light.direction.lerpVectors(a.direction, b.direction, t)
  light.sun.lerpColors(a.sun, b.sun, t)
  light.sky.lerpColors(a.sky, b.sky, t)
  light.intensity = MathUtils.lerp(a.exposure, b.exposure, t) * light.direction.length()
  return light
}
