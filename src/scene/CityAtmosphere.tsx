import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, PlaneGeometry, Vector3 } from 'three'
import type { Vec3 } from '../camera/math'
import { clock } from '../timeline/clock'
import { EVENTS } from '../timeline/events'
import { activeBlasts } from '../timeline/model'
import { cityBillows, reflectedHeat, sampleBillow } from './cityBlast'
import { smokeTexture } from './effectTextures'
import type { HeightField } from './heightField'

const vertex = /* glsl */ `
  attribute vec4 originSize;
  attribute vec2 look;
  varying vec2 vUv;
  varying float vAlpha;
  void main() {
    float c = cos(look.y), s = sin(look.y);
    vUv = mat2(c, s, -s, c) * (uv - .5) + .5;
    vAlpha = look.x;
    vec4 view = modelViewMatrix * vec4(originSize.xyz, 1.);
    view.xy += position.xy * originSize.w * vec2(1., .69);
    gl_Position = projectionMatrix * view;
  }
`

const fragment = /* glsl */ `
  uniform sampler2D uSmoke;
  uniform float uHeat;
  varying vec2 vUv;
  varying float vAlpha;
  void main() {
    vec4 texel = texture2D(uSmoke, vUv);
    vec3 tint = vec3(1.42,.99,.59);
    tint += uHeat * vec3(1.65,.31,.025);
    gl_FragColor = vec4((texel.rgb * .64 + .36) * tint, texel.a * vAlpha);
    #include <colorspace_fragment>
  }
`

/** Draw dust after the terrain and before the flags in the opaque queue. */
export function CityAtmosphere({ centre, ground }: {
  centre: Vec3
  ground: HeightField
}) {
  const mesh = useRef<Mesh>(null)
  const uniforms = useMemo(() => ({ uHeat: { value: 0 }, uSmoke: { value: smokeTexture(1) } }), [])
  const { puffs, geometry, origins, looks, point } = useMemo(() => {
    const puffs = cityBillows(centre, ground)
    const quad = new PlaneGeometry()
    const geometry = new InstancedBufferGeometry()
    geometry.setIndex(quad.index)
    geometry.setAttribute('position', quad.getAttribute('position'))
    geometry.setAttribute('uv', quad.getAttribute('uv'))
    const origins = new InstancedBufferAttribute(new Float32Array(puffs.length * 4), 4)
    const looks = new InstancedBufferAttribute(new Float32Array(puffs.length * 2), 2)
    geometry.setAttribute('originSize', origins)
    geometry.setAttribute('look', looks)
    return { puffs, geometry, origins, looks, point: new Vector3() }
  }, [centre, ground])
  useEffect(() => () => geometry.dispose(), [geometry])

  const prepared = useRef(false)
  useFrame(() => {
    const blast = activeBlasts(EVENTS, clock.time).find(b => b.blast.at === 'centro')
    const age = blast?.age ?? -1
    uniforms.uHeat.value = reflectedHeat(age)
    let count = 0
    if (blast) {
      for (const puff of puffs) {
        const alpha = sampleBillow(puff, age, point)
        if (!alpha) continue
        const t = (age - puff.start) / puff.life
        const size = 25 * (0.6 + puff.seed * 0.4 + t)
        origins.setXYZW(count, point.x + centre.x, point.y, point.z + centre.z, size)
        looks.setXY(count, alpha * 0.92 * blast.strength, puff.seed * 6 + t)
        count++
      }
    }
    // Submit one zero-size instance with the first map frame. This initializes
    // the shader, attributes and texture before the first puff, without touching
    // any pixels. A compile-only warmup still stalls on first use on ANGLE.
    if (!prepared.current) {
      prepared.current = true
      if (!count) count = 1
    }
    mesh.current!.visible = count > 0
    geometry.instanceCount = count
    if (count) origins.needsUpdate = looks.needsUpdate = true
  })
  return (
    <mesh ref={mesh} geometry={geometry} visible={false} renderOrder={1} frustumCulled={false} raycast={() => null}>
      <shaderMaterial uniforms={uniforms} vertexShader={vertex} fragmentShader={fragment}
        blending={CustomBlending} blendSrcAlpha={OneFactor} depthWrite={false} toneMapped={false} />
    </mesh>
  )
}
