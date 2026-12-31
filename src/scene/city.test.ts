import { describe, expect, it } from 'vitest'
import { cityGeometry, streetDepth } from './city'

const centre = { x: -84, z: 95 }
const slope = (x: number, z: number) => 7 + x * 0.01 + z * 0.02

describe('city relief', () => {
  const city = cityGeometry(slope, centre)
  const p = city.getAttribute('position')

  it('batches the complete city into a single indexed mesh with finite attributes', () => {
    expect(city.groups).toHaveLength(0)
    expect(city.index!.count / 3).toBeLessThan(20000)
    expect(city.index!.array.every(i => i < p.count)).toBe(true)
    for (const key of ['position', 'color', 'normal']) {
      const a = city.getAttribute(key)
      expect(a.count).toBe(p.count)
      expect(a.array.every(Number.isFinite)).toBe(true)
    }
  })

  it('keeps the raised cathedral west of the blast and every roof inside the depth patch', () => {
    const depth = streetDepth(slope, centre)
    depth.computeBoundingBox()
    city.computeBoundingBox()
    const box = city.boundingBox!, patch = depth.boundingBox!
    for (const key of ['x', 'z'] as const) {
      expect(box.min[key]).toBeGreaterThan(patch.min[key])
      expect(box.max[key]).toBeLessThan(patch.max[key])
    }
    const towers = new Set<number>()
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) - slope(p.getX(i), p.getZ(i)) < 43) continue
      const x = p.getX(i) - centre.x
      expect(x).toBeLessThan(-30)
      towers.add(Math.sign(x + 50))
    }
    expect(towers.size).toBe(2)
  })

  it('restores the valley floor for map overlays, including after a change of elevation', () => {
    const patch = streetDepth(slope, centre).getAttribute('position')
    for (let i = 0; i < patch.count; i++) {
      expect(patch.getY(i)).toBeCloseTo(slope(patch.getX(i), patch.getZ(i)) - 0.25)
    }
    const higher = cityGeometry((x, z) => slope(x, z) + 10, centre).getAttribute('position')
    expect(higher.count).toBe(p.count)
    for (let i = 0; i < p.count; i += 101) expect(higher.getY(i) - p.getY(i)).toBeCloseTo(10)
  })
})
