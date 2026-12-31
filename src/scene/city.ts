import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Matrix4, PlaneGeometry, SphereGeometry, Vector3 } from 'three'
import type { HeightField } from './heightField'

// Hand-fitted street frontages on the engraved plan, relative to the centre
// pin. These are miniature blocks, not a survey of individual 1914 buildings.
// Start and end of the street, then the lot depth.
const streets = [
  [-211, 31, -149, 5, 10], [-190, 37, -130, 11, 10],
  [-182, 48, -139, 30, 10], [-179, 60, -135, 42, 10],
  [-175, 72, -131, 54, 10], [-162, 81, -127, 66, 10],
  [-148, 89, -121, 78, 9], [-135, 98, -106, 88, 8],
  [-129, 18, -75, 2, 11], [-126, 32, -68, 15, 11],
  [-122, 46, -65, 30, 11], [-118, 60, -61, 44, 11],
  [-113, 74, -55, 58, 11], [-105, 86, -46, 70, 10],
  [-83, 93, -50, 84, 9], [-47, 47, -6, 41, 10],
  [-43, 60, 0, 54, 10], [-39, 73, -1, 67, 10],
  [-29, 83, 3, 79, 8], [10, 39, 68, 37, 9],
  [13, 51, 74, 50, 9], [13, 63, 96, 64, 9], [9, 75, 78, 76, 8],
  [-125, -4, -83, -26, 10], [-111, 3, -71, -17, 9],
  [-84, -40, -31, -61, 11], [-65, -34, -16, -54, 9],
  [-29, -73, 28, -84, 10], [-10, -63, 39, -73, 9],
  [-11, -42, 31, -60, 10], [-7, -29, 48, -52, 10],
  [0, -18, 74, -47, 10], [15, -10, 66, -29, 10],
  [20, 3, 62, -13, 9], [53, -65, 116, -91, 9],
  [64, -57, 104, -74, 8], [85, -45, 119, -57, 8],
] as const

// Principal roads through the gaps in the blocks, west to east and uphill.
export const avenues = [
  [[-182, 82], [-135, 67], [-84, 51], [-52, 42], [-2, 33], [48, 31], [78, 34]],
  [[-153, 7], [-142, 24], [-130, 49], [-116, 79], [-109, 92]],
  [[-73, -25], [-63, 2], [-54, 24], [-49, 43], [-42, 71], [-37, 85]],
  [[-28, 9], [-23, -13], [-14, -35], [2, -51], [43, -66], [65, -83]],
  [[3, 74], [6, 52], [3, 29], [0, 13], [22, 11], [58, -1]],
  [[-146, 0], [-97, -22], [-51, -43], [-13, -60], [21, -68]],
] as const

export const cathedral = { x: -46, z: -14, yaw: -0.33 }

const roofs = ['#deb58c', '#ce9779', '#e0b58d', '#ebcda4', '#b77660', '#ce9c78']
const stone = '#ffcba6', trim = '#fff2cf', recess = '#542f2a', tile = '#cd7157'

/** Bake repeated shapes into one indexed, vertex-coloured mesh. No per-house
 * materials, scene nodes, texture requests or frame callbacks. */
export function cityGeometry(ground: HeightField, centre: { x: number; z: number }) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const cube = new BoxGeometry()
  // Hipped tile roof, with a short ridge along the long axis.
  const hip = new BoxGeometry()
  const corners = hip.getAttribute('position')
  for (let i = 0; i < corners.count; i++) {
    if (corners.getY(i) > 0) {
      corners.setX(i, corners.getX(i) * 0.58)
      corners.setZ(i, corners.getZ(i) * 0.08)
    }
  }
  const drum = new CylinderGeometry(1, 1, 1, 8)
  const dome = new SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)
  let landmark = false
  const placement = new Matrix4(), local = new Matrix4(), point = new Vector3(), color = new Color()
  const anchor = (x: number, z: number, yaw: number) => {
    x += centre.x
    z += centre.z
    placement.makeRotationY(yaw).setPosition(x, ground(x, z), z)
  }
  function shape(x: number, y: number, z: number, w: number, h: number, d: number, tint: string, form: BufferGeometry = cube) {
    const offset = positions.length / 3
    const attr = form.getAttribute('position')
    local.makeScale(w, h, d).setPosition(x, y, z).premultiply(placement)
    color.set(tint).multiplyScalar(landmark ? 2.05 : 1.28)
    for (let i = 0; i < attr.count; i++) {
      point.fromBufferAttribute(attr, i).applyMatrix4(local)
      positions.push(point.x, point.y, point.z)
      colors.push(color.r, color.g, color.b)
    }
    for (const index of form.index!.array) indices.push(offset + index)
  }

  // Drape both sides of each road independently, keeping the edge and centre
  // in the same mesh as the houses. Short sections follow the valley floor.
  for (const road of avenues) {
    for (let j = 1; j < road.length; j++) {
      const [x, z] = road[j - 1], [endX, endZ] = road[j]
      const dx = endX - x, dz = endZ - z
      const length = Math.hypot(dx, dz)
      const steps = Math.ceil(length / 5)
      for (let k = 0; k <= steps; k++) {
        for (const side of [-2.6, -1.9, 1.9, 2.6]) {
          const px = centre.x + x + dx * k / steps - dz * side / length
          const pz = centre.z + z + dz * k / steps + dx * side / length
          positions.push(px, ground(px, pz) + 0.52, pz)
          color.set(Math.abs(side) > 2 ? '#714b32' : '#f3d79e')
          colors.push(color.r, color.g, color.b)
        }
        if (k === 0) continue
        const first = positions.length / 3 - 8
        for (let i = first; i < first + 3; i++) indices.push(i, i + 1, i + 4, i + 1, i + 5, i + 4)
      }
    }
  }

  for (const [x, z, endX, endZ, depth] of streets) {
    const dx = endX - x, dz = endZ - z
    const length = Math.hypot(dx, dz)
    const lots = Math.round(length / 7.2)
    // Uneven plot boundaries, shared exactly between neighbours.
    let start = 0
    for (let i = 0; i < lots; i++) {
      const seed = Math.abs(31 * x + 17 * z + 13 * i)
      const end = i === lots - 1 ? 1 : (i + 1 + Math.sin(seed * 3.7) * 0.23) / lots
      const pitch = length * (end - start)
      const t = (start + end) / 2
      start = end
      anchor(x + t * dx, z + t * dz, Math.atan2(-dz, dx))
      // Paving follows the slope in short sections. Leave alleys every few lots.
      shape(0, -0.62, 0, pitch + 0.05, 1.8, depth + 2, '#e3c59b')
      const w = pitch - (i % 4 === 0 ? 2.2 : 0.85)
      const d = depth - 2 - seed % 4
      const h = 2.5 + (seed % 7) * 0.5
      const offset = (seed % 3 - 1) * 0.7
      shape(0, (h - 1) / 2, offset, w, h + 1, d, '#d19b7b')
      shape(0, h, offset, w + 0.45, 0.5, d + 0.45, '#f4d4a0')
      if (seed % 3 === 0) {
        shape(0, h + 1, offset, w, 1.8, d, '#ba684e', hip)
      } else {
        shape(0, h + 0.32, offset, w - 0.6, 0.2, d - 0.6, roofs[seed % roofs.length])
        if (seed % 2) shape(-w * 0.22, h + 0.8, offset - 1, w * 0.38, 1, d * 0.4, '#eed1a0')
      }
    }
  }

  // A deliberately enlarged landmark on the west side of the blast plaza.
  // Latin cross, lower side aisles, octagonal drum and paired bell towers.
  landmark = true
  anchor(cathedral.x, cathedral.z, cathedral.yaw)
  placement.scale(new Vector3(1.12, 1.26, 1.12))
  shape(0, -0.6, 0, 36, 3, 44, '#edc78e')
  shape(0, 1, 0, 31, 1, 39, '#b57552')
  shape(0, 5, -1, 21, 8, 34, stone)
  shape(0, 9, -1, 22, 1, 34, tile)
  shape(0, 8, -1, 10, 12, 35, stone)
  shape(0, 14, -1, 11, 1, 36, tile)
  shape(0, 7, -8, 30, 11, 10, stone)
  shape(0, 13, -8, 31, 1.2, 11, tile)
  shape(0, 15, -8, 8, 5, 8, trim, drum)
  shape(0, 17.5, -8, 8.4, 1, 8.4, tile, drum)
  shape(0, 18, -8, 7.8, 8, 7.8, '#8bb3a4', dome)
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * i / 4
    shape(Math.cos(a) * 7.85, 15.5, -8 + Math.sin(a) * 7.85, 1.5, 4, 1.5, stone)
  }
  shape(0, 27, -8, 1.6, 3, 1.6, trim, drum)
  shape(0, 28.5, -8, 1.8, 2, 1.8, tile, dome)
  for (const side of [-1, 1]) {
    const x = 10 * side
    shape(x, 8, 13, 7, 14, 7, stone)
    for (const y of [15, 21, 27]) {
      shape(x, y, 13, 8, 1, 8, trim)
      if (y === 27) break
      shape(x, y + 3, 13, 5, 5, 5, recess)
      for (const a of [-3, 3]) for (const b of [-3, 3]) shape(x + a, y + 3, 13 + b, 1.4, 5, 1.4, stone)
    }
    shape(x, 27.8, 13, 4.4, 1.2, 4.4, stone, drum)
    shape(x, 28.4, 13, 3.7, 5, 3.7, tile, dome)
    shape(x, 34.4, 13, 1, 4.5, 1, trim)
    shape(x, 35, 13, 3.5, 0.9, 1, trim)
    for (let i = -13; i <= 6; i += 5) shape(side * 10.6, 5, i, 1, 8, 1.6, trim)
  }
  shape(0, 8, 15, 14, 14, 4, stone)
  shape(0, 5, 17, 4, 7, 0.5, recess)
  for (const x of [-5, -3, 3, 5]) shape(x, 8, 17.4, 0.9, 13, 1, trim)
  for (const y of [9, 15]) shape(0, y, 17, 14, 0.8, 2, trim)
  const roundel = new CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2)
  shape(0, 12, 17.4, 2.5, 2.5, 0.8, trim, roundel)
  shape(0, 12, 18, 1.7, 1.7, 0.6, recess, roundel)
  shape(0, 16, 16, 9, 1.6, 3, stone)
  shape(0, 17.5, 16, 6, 1.5, 3, trim)
  shape(0, 19.4, 16, 0.8, 3.5, 1, trim)
  shape(0, 20, 16, 3, 0.7, 1, trim)

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

/** Restore the terrain depth locally after the opaque miniature. Troops, paths
 * and smoke are transparent map symbols, and must pass over the roofs. */
export function streetDepth(ground: HeightField, centre: { x: number; z: number }) {
  const patch = new PlaneGeometry(392, 248, 49, 31)
  patch.rotateX(-Math.PI / 2)
  patch.translate(centre.x - 44, 0, centre.z)
  const p = patch.getAttribute('position')
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)) - 0.25)
  return patch
}
