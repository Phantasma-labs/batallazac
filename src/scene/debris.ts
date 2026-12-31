import { Color, InstancedMesh, MeshBasicMaterial, Object3D, OctahedronGeometry } from 'three'
import type { Vec3 } from '../camera/math'
import type { HeightField } from './heightField'
import { hash01 } from './impactEffect'

/** Ballistic flight with time expressed as a fraction of the particle lifetime.
 * Return the settled end point rather than integrating forward so a seek can replay it. */
export function fragmentAt(t: number, distance: number, peak: number) {
  const u = Math.max(0, Math.min(t, 1))
  return { radius: distance * u, height: 4 * peak * u * (1 - u) }
}

/** A shared draw for the dark fragments and incandescent streaks from one attack. */
export function debrisPool(slots: number, city: boolean, seed: number) {
  const count = city ? 126 : 14
  const mesh = new InstancedMesh(new OctahedronGeometry(1), new MeshBasicMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
  }), slots * count)
  mesh.frustumCulled = false
  mesh.renderOrder = 5.8
  mesh.raycast = () => null
  const transform = new Object3D()
  const shards = Array.from({ length: count }, (_, i) => {
    const hot = i % 3 !== 0
    const r = hash01(seed + i * 11.9)
    const color = new Color(hot ? (r > 0.45 ? '#ffb43e' : '#fff1ab') : '#3c2619')
    return {
      color, hot, angle: i * 2.39996, distance: 0.95 + 3.8 * r,
      peak: 0.8 + 4.5 * hash01(seed * 1.8 + i * 9.13),
      life: 0.45 + 0.55 * hash01(seed + i * 3.71),
      size: (hot ? 0.023 : 0.048) * (0.62 + hash01(seed + i * 1.35)),
    }
  })
  let written = 0
  return {
    mesh,
    burst(origin: Vec3, unit: number, age: number, cycle: number, ground: HeightField) {
      if (age <= 0 || age >= 1) return
      for (const s of shards) {
        const t = age / s.life
        if (t >= 1) continue
        const phase = s.angle + cycle * 1.71
        const dx = Math.cos(phase), dz = Math.sin(phase)
        const { radius, height } = fragmentAt(t, s.distance, s.peak)
        const x = origin.x + dx * radius * unit, z = origin.z + dz * radius * unit
        const y = origin.y + height * unit
        const floor = ground(x, z)
        // A piece sinks into an uphill slope on descent or settles at the end of its arc.
        if (t > 0.5 && y < floor) continue
        const size = unit * s.size * Math.min(1, (1 - t) * 5, t * 12)
        transform.position.set(x, Math.max(y, floor) + size, z)
        if (s.hot) {
          transform.rotation.set(0, Math.PI / 2 - phase, 0)
          transform.rotateX(-Math.atan2(4 * s.peak * (1 - 2 * t), s.distance))
        } else transform.rotation.set(phase + 8 * t, 5 * t, phase)
        transform.scale.set(size, size, size * (s.hot ? 6 - 4 * t : 1.5))
        transform.updateMatrix()
        mesh.setMatrixAt(written, transform.matrix)
        mesh.setColorAt(written++, s.color)
      }
    },
    finish() {
      mesh.count = written
      mesh.visible = written > 0
      if (written) {
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor!.needsUpdate = true
      }
      written = 0
    },
    dispose() {
      mesh.geometry.dispose()
      mesh.material.dispose()
      mesh.dispose()
    },
  }
}
