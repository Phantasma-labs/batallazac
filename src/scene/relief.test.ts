import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial, Texture } from 'three'
import { expect, it } from 'vitest'
import { makeHeightIndex } from './heightIndex'
import { heightFieldOf } from './heightField'
import { reliefFloor, reliefHeight } from './relief'
import { illustratedUVs, landmarks } from './registration'

it('registers the V04 landmarks without shifting the paper border', () => {
  const uv = new Float32BufferAttribute(landmarks.flatMap(([x, y]) => [x / 960, y / 549]), 2)
  const mapped = illustratedUVs(uv)
  landmarks.forEach(([, , x, y], i) => {
    expect(mapped.getX(i) * 960).toBeCloseTo(x, 2)
    expect(mapped.getY(i) * 549).toBeCloseTo(y, 2)
  })
  const edges = new Float32BufferAttribute([0, .6, .7, 0, 1, .4, .3, 1], 2)
  expect(illustratedUVs(edges).array).toEqual(edges.array)
})

it('preserves low ground and strengthens ridges without inverting slopes', () => {
  expect(reliefHeight(-0.5)).toBe(-0.5)
  expect(reliefHeight(11)).toBe(11)
  for (let h = 12; h <= 36; h++) expect(reliefHeight(h)).toBeGreaterThan(reliefHeight(h - 1))
  expect(reliefHeight(35)).toBeCloseTo(50.6)
})

it('gives both height samplers the same relief without altering the original', () => {
  const mesh = new Mesh(new BufferGeometry(), new MeshStandardMaterial({ map: new Texture() }))
  mesh.userData.normalMap = 'extras/floor_normal.webp'
  mesh.name = 'floor'
  mesh.geometry.setAttribute('position', new Float32BufferAttribute([0, 35, 0, 0, 35, 10, 10, 35, 0], 3))
  const uv = new Float32BufferAttribute([0, 0, 0, 1, 1, 0], 2)
  mesh.geometry.setAttribute('uv', uv)
  const expedition = new Texture()
  const raised = reliefFloor(mesh, expedition)
  expect(reliefFloor(mesh, expedition)).toBe(raised)
  const geometry = (raised as Mesh).geometry
  expect(raised.userData.normalMap).toBeUndefined()
  expect(mesh.userData.normalMap).toBe('extras/floor_normal.webp')
  expect(geometry.getAttribute('uv1').count).toBe(uv.count)
  expect(mesh.geometry.hasAttribute('uv1')).toBe(false)
  expect(geometry.getAttribute('uv').array).toEqual(uv.array)
  for (let i = 0; i < uv.count; i++) {
    const p = geometry.getAttribute('position')
    expect(p.getX(i)).toEqual(mesh.geometry.getAttribute('position').getX(i))
    expect(p.getZ(i)).toEqual(mesh.geometry.getAttribute('position').getZ(i))
  }
  expect(makeHeightIndex(mesh)(2, 2)).toBe(35)
  expect(makeHeightIndex(raised)(2, 2)).toBeCloseTo(50.6)
  expect(heightFieldOf(raised)(2, 2)).toBeCloseTo(50.6)
})
