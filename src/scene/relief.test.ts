import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three'
import { expect, it } from 'vitest'
import { makeHeightIndex } from './heightIndex'
import { heightFieldOf } from './heightField'
import { reliefFloor, reliefHeight } from './relief'

it('preserves low ground and strengthens ridges without inverting slopes', () => {
  expect(reliefHeight(-0.5)).toBe(-0.5)
  expect(reliefHeight(11)).toBe(11)
  for (let h = 12; h <= 36; h++) expect(reliefHeight(h)).toBeGreaterThan(reliefHeight(h - 1))
  expect(reliefHeight(35)).toBeCloseTo(50.6)
})

it('gives both height samplers the same relief without altering the original', () => {
  const mesh = new Mesh(new BufferGeometry())
  mesh.name = 'floor'
  mesh.geometry.setAttribute('position', new Float32BufferAttribute([0, 35, 0, 0, 35, 10, 10, 35, 0], 3))
  const raised = reliefFloor(mesh)
  expect(reliefFloor(mesh)).toBe(raised)
  expect(makeHeightIndex(mesh)(2, 2)).toBe(35)
  expect(makeHeightIndex(raised)(2, 2)).toBeCloseTo(50.6)
  expect(heightFieldOf(raised)(2, 2)).toBeCloseTo(50.6)
})
