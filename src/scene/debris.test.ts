import { expect, it } from 'vitest'
import { debrisPool, fragmentAt } from './debris'

it('launches, crests and returns to grade on a repeatable arc', () => {
  expect(fragmentAt(0, 6, 4)).toEqual({ radius: 0, height: 0 })
  expect(fragmentAt(0.5, 6, 4)).toEqual({ radius: 3, height: 4 })
  expect(fragmentAt(1, 6, 4)).toEqual({ radius: 6, height: 0 })
})

it('reuses one batch across seeks and removes descending fragments under terrain', () => {
  const pool = debrisPool(1, true, 91)
  const draw = (age: number, elevation = 0) => {
    pool.burst({ x: 0, y: 0, z: 0 }, 1, age, 0, () => elevation)
    pool.finish()
    return pool.mesh.count
  }
  expect(draw(0.2)).toBe(126)
  const first = pool.mesh.instanceMatrix.array.slice()
  expect(draw(0.7)).toBeGreaterThan(0)
  expect(draw(0.7, 20)).toBe(0)
  expect(draw(1)).toBe(0)
  expect(pool.mesh.visible).toBe(false)
  draw(0.2)
  expect(pool.mesh.instanceMatrix.array).toEqual(first)
  pool.dispose()
})
