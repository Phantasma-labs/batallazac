import { expect, it } from 'vitest'
import { daylight } from './daylight'

it('lengthens shadows and warms the key on the approach to the city', () => {
  const noon = daylight(720)
  const overhead = noon.direction.length()
  const blue = noon.sun.b
  const assault = daylight(1010)
  expect(assault.direction.length()).toBeGreaterThan(overhead)
  expect(assault.sun.b).toBeLessThan(blue)
  expect(assault.sky.b).toBeGreaterThan(assault.sky.r)
})

it('returns to the same impact light after rewinding from dusk', () => {
  const snapshot = (t: number) => {
    const { direction, sun, sky, intensity } = daylight(t)
    return [...direction.toArray(), ...sun.toArray(), ...sky.toArray(), intensity]
  }
  const impact = snapshot(1020)
  expect(snapshot(1140)).not.toEqual(impact)
  expect(snapshot(1020)).toEqual(impact)
  expect(snapshot(0)).toEqual(snapshot(600))
  expect(snapshot(1200)).toEqual(snapshot(1140))
})
