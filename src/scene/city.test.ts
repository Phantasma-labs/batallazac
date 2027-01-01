import { expect, it } from 'vitest'
import { avenues } from './city'

it('keeps dust paths on the engraved streets around the blast plaza', () => {
  expect(avenues).toHaveLength(6)
  for (const road of avenues) {
    expect(road.length).toBeGreaterThan(1)
    for (const [x, z] of road) {
      expect(Math.abs(x)).toBeLessThan(190)
      expect(Math.abs(z)).toBeLessThan(100)
    }
  }
})
