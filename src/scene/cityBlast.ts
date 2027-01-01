import { MathUtils, Vector3 } from 'three'
import type { Vec3 } from '../camera/math'
import { avenues } from './city'
import { blastLook, hash01, WIND } from './impactEffect'
import type { HeightField } from './heightField'

/** Linear intensity at the hearth. The first pulse and the softer reflected
 * flame both follow clock minutes, including backwards seeks and pauses. */
export function reflectedHeat(age: number): number {
  if (age <= 0 || age >= 16) return 0
  const flicker = 1 + 0.1 * Math.sin(age * 4.3) + 0.06 * Math.sin(age * 8.1)
  return blastLook(age).bloom * flicker * (1 - MathUtils.smoothstep(age, 10, 16))
}

type Billow = { x: number; y: number; z: number; start: number; life: number; seed: number }

/** Sample the actual street polylines. Pressure arrives later on distant
 * blocks. */
export function cityBillows(centre: Vec3, ground: HeightField) {
  const result: Billow[] = []
  for (const road of avenues) {
    for (let j = 1; j < road.length; j++) {
      const [x, z] = road[j - 1], [endX, endZ] = road[j]
      const count = Math.ceil(Math.hypot(endX - x, endZ - z) / 8)
      for (let i = 0; i < count; i++) {
        const seed = hash01(result.length + 17)
        const t = (i + seed) / count
        const px = x + t * (endX - x), pz = z + t * (endZ - z)
        const distance = Math.hypot(px, pz)
        if (distance > 145) continue
        result.push({
          x: px, z: pz, y: ground(centre.x + px, centre.z + pz),
          start: distance / 15 + seed * 0.6, life: 5 + seed * 4, seed,
        })
      }
    }
  }
  return result
}

export function sampleBillow(b: Billow, age: number, out: Vector3) {
  const t = (age - b.start) / b.life
  if (t <= 0 || t >= 1) return 0
  const lift = MathUtils.smoothstep(t, 0.32, 0.94)
  const reach = (5 + 9 * b.seed) * (1 - (1 - t) ** 3) / Math.max(1, Math.hypot(b.x, b.z))
  out.set(b.x * (1 + reach) + WIND.x * lift * 8, b.y + 2.5 + 5 * t, b.z * (1 + reach) + WIND.z * lift * 8)
  return MathUtils.smoothstep(t, 0, 0.14) * (1 - MathUtils.smoothstep(t, 0.33, 1))
}
