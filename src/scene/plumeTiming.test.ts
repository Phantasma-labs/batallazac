import { expect, it } from 'vitest'
import { plumeTiming } from './impactEffect'

it('recreates the city plume when scrubbing backwards and leaves repeating attacks on elapsed time', () => {
  const start = plumeTiming(0, 0)
  const fire = plumeTiming(1, 3)
  const smoke = plumeTiming(15, 6)
  expect(start.rise).toBe(0)
  expect(smoke.rise).toBeGreaterThan(fire.rise)
  expect(fire.blast!.bloom).toBeGreaterThan(smoke.blast!.bloom)
  expect(plumeTiming(1, 10)).toEqual(fire)
  expect(plumeTiming(undefined, 10)).toEqual({ time: 10, rise: 1, blast: null })
})
