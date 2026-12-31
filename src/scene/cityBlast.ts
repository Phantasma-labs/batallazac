import { MathUtils, Vector3, type MeshStandardMaterial } from 'three'
import type { Vec3 } from '../camera/math'
import { avenues, cathedral } from './city'
import { blastLook, hash01, WIND } from './impactEffect'
import type { HeightField } from './heightField'

/** Linear intensity at the hearth. The first pulse and the softer reflected
 * flame both follow clock minutes, including backwards seeks and pauses. */
export function reflectedHeat(age: number): number {
  if (age <= 0 || age >= 16) return 0
  const flicker = 1 + 0.1 * Math.sin(age * 4.3) + 0.06 * Math.sin(age * 8.1)
  return blastLook(age).bloom * flicker * (1 - MathUtils.smoothstep(age, 10, 16))
}

// Limit the transient light to the city material. No scene-wide light variant
// or moving shadow map. Both the light vector and surface normal are in view space.
export function lightCity(material: MeshStandardMaterial, centre: Vec3, heat: { value: number }) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uCityHeat = heat
    shader.uniforms.uFirePosition = { value: new Vector3(centre.x, centre.y + 41, centre.z) }
    shader.fragmentShader = 'uniform float uCityHeat; uniform vec3 uFirePosition;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `if (uCityHeat > 0.) {
        vec3 ray = (viewMatrix * vec4(uFirePosition, 1.)).xyz + vViewPosition;
        float exposure = max(dot(normal, normalize(ray)), 0.);
        float attenuation = 1. / (1. + dot(ray, ray) / 3500.);
        vec3 fire = vec3(1., .27, .045) * (0.16 + exposure) * attenuation;
        outgoingLight += (diffuseColor.rgb + .16) * fire * (5.6 * uCityHeat);
      }
      #include <opaque_fragment>`,
    )
  }
}

type Billow = { x: number; y: number; z: number; start: number; life: number; seed: number; side: number }

/** Sample the actual street polylines. Pressure arrives later on distant
 * blocks. The darker front splits at the church and curls around both flanks. */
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
          start: distance / 15 + seed * 0.6, life: 5 + seed * 4, seed, side: 0,
        })
      }
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const seed = hash01(i + 51 + side * 13)
      result.push({
        x: cathedral.x, z: cathedral.z, y: ground(centre.x + cathedral.x, centre.z + cathedral.z),
        start: 1.3 + i * 0.85 + seed * 0.5, life: 12 + seed * 4, seed, side,
      })
    }
  }
  return result
}

const cos = Math.cos(cathedral.yaw), sin = Math.sin(cathedral.yaw)

/** In-place sample in city coordinates. The rising wake clears the belfries
 * before it joins the north-east drift of the main plume. */
export function sampleBillow(b: Billow, age: number, out: Vector3) {
  const t = (age - b.start) / b.life
  if (t <= 0 || t >= 1) return 0
  const lift = MathUtils.smoothstep(t, 0.32, 0.94)
  if (b.side) {
    const arc = Math.min(t * 1.65, 1) * Math.PI
    const x = 26 * Math.cos(arc), z = b.side * (25 + b.seed * 6) * Math.sin(arc)
    out.set(b.x + x * cos + z * sin + WIND.x * lift * 68,
      b.y + 5 + 51 * lift + 7 * t, b.z - x * sin + z * cos + WIND.z * lift * 68)
  } else {
    const reach = (5 + 9 * b.seed) * (1 - (1 - t) ** 3) / Math.max(1, Math.hypot(b.x, b.z))
    out.set(b.x * (1 + reach) + WIND.x * lift * 8, b.y + 2.5 + 5 * t, b.z * (1 + reach) + WIND.z * lift * 8)
  }
  return MathUtils.smoothstep(t, 0, 0.14) * (1 - MathUtils.smoothstep(t, 0.33, 1))
}
