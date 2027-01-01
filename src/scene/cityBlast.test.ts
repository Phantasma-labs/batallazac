import { Vector3 } from 'three'
import { expect, it } from 'vitest'
import { cityBillows, reflectedHeat, sampleBillow } from './cityBlast'

const centre = { x: -84, y: 8, z: 95 }
const ground = (x: number, z: number) => 8 + 0.01 * x + 0.02 * z
const clouds = cityBillows(centre, ground)

it('lights the city at ignition, then cools to the normal daylight exposure', () => {
  expect([-1, 0, 16, 30].map(reflectedHeat)).toEqual([0, 0, 0, 0])
  expect(reflectedHeat(0.25)).toBeGreaterThan(reflectedHeat(4))
  expect(reflectedHeat(4)).toBeGreaterThan(reflectedHeat(8))
})

it('releases street dust from the terrain in order of distance from the plaza', () => {
  expect(clouds.length).toBeGreaterThan(60)
  for (const p of clouds) {
    expect(p.y).toBeCloseTo(ground(centre.x + p.x, centre.z + p.z))
    expect(p.start - Math.hypot(p.x, p.z) / 15).toBeCloseTo(p.seed * 0.6)
  }
})

it('resets when scrubbing and reproduces the same billows without playback history', () => {
  const sample = (age: number) => clouds.flatMap(p => {
    const point = new Vector3()
    const alpha = sampleBillow(p, age, point)
    return alpha ? [alpha, ...point.toArray()] : []
  })
  const peak = sample(4)
  expect(peak.length).toBeGreaterThan(0)
  expect(sample(15)).not.toEqual(peak)
  expect(sample(30)).toEqual([])
  expect(sample(-1)).toEqual([])
  expect(sample(4)).toEqual(peak)
})
