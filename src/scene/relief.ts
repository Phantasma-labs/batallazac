import { MathUtils, Mesh, MeshStandardMaterial, type Object3D } from 'three'
import { parchment } from './parchment'

// The baked map's city sits at roughly 11 units. Preserve the valley and
// ease into stronger relief on the ridges without changing plan coordinates.
export function reliefHeight(y: number): number {
  const rise = Math.max(0, y - 11)
  return y + rise * (0.35 + 0.3 * MathUtils.smoothstep(rise, 0, 24))
}

const floors = new WeakMap<Object3D, Object3D>()

/** One geometry for the visible floor, height queries and GPU trail projection.
 * Clone before shaping so remounts cannot compound the effect on the GLTF cache. */
export function reliefFloor(source: Object3D): Object3D {
  const cached = floors.get(source)
  if (cached) return cached
  const floor = source.clone()
  floor.traverse(mesh => {
    if (!(mesh instanceof Mesh) || mesh.name !== 'floor') return
    const geometry = mesh.geometry.clone()
    const p = geometry.getAttribute('position')
    for (let i = 0; i < p.count; i++) p.setY(i, reliefHeight(p.getY(i)))
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    mesh.geometry = geometry
    if (mesh.material instanceof MeshStandardMaterial && mesh.material.map) mesh.material = parchment(mesh.material)
  })
  floors.set(source, floor)
  return floor
}
