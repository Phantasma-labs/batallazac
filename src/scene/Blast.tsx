import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Mesh, PerspectiveCamera, PlaneGeometry, ShaderMaterial } from 'three'
import { clock } from '../timeline/clock'
import { EVENTS } from '../timeline/events'
import { activeBlasts, type Blast as BlastData } from '../timeline/model'
import { Impact } from './Impact'
import { EXPLOSION, blastLook, effectUnit, seedOf } from './impactEffect'
import { worldPerPixel } from './screenScale'
import type { LiveAttack } from './Tracers'
import type { Board } from './useBoard'

// A rising sheet of fire with progressively smaller, wind-sheared folds.
// The inner flame is opaque enough to retain its colour over bright parchment.
const FIRE = /* glsl */ `
  uniform float uAge;
  uniform float uHeat;
  varying vec2 vUv;
  float hash(vec2 p) {
    vec3 a = fract(p.xyx * vec3(.1031, .1030, .0973));
    a += dot(a, a.yzx + 33.33);
    return fract((a.x + a.y) * a.z);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
  }
  float billows(vec2 p) {
    float sum = 0.0, weight = 0.52;
    for (int i = 0; i < 5; i++) {
      sum += noise2(p)*weight;
      p = mat2(1.6,1.25,-1.25,1.6)*p + 13.7;
      weight *= 0.5;
    }
    return sum;
  }
  void main() {
    vec2 p = vUv*2.0-1.0;
    vec2 flow = p*vec2(4.2,3.4) - vec2(.21,.64)*uAge;
    float n = billows(flow + billows(flow*0.68)*2.6);
    float radius = length(p*vec2(1.0,1.1));
    float core = 0.61 - radius + (n-.48)*1.18;
    float heat = clamp(core*1.5 + .18 - p.y*.28 + uHeat*.15, 0.0, 1.0);
    vec3 color = mix(vec3(.095,.03,.013),vec3(1.,.085,.002),smoothstep(.08,.5,heat));
    color = mix(color,vec3(1.,.6,.04),smoothstep(.43,.78,heat));
    color = mix(color,vec3(1.,.97,.69),smoothstep(.72,1.,heat));
    float alpha = smoothstep(-.12,.14,core)*(1.-smoothstep(.74,1.,radius));
    float halo = (1.0 - smoothstep(.2,1.,radius)) * uHeat * .85;
    color = mix(vec3(1.,.27,.018),color,alpha);
    gl_FragColor = vec4(color,max(alpha,halo)*smoothstep(0.,.35,uHeat));
    #include <colorspace_fragment>
  }
`

/** Keep the initial detonation, dust and smoke on the same clock when seeking in either direction. */
export function Blast({ blast, board }: { blast: BlastData; board: Board }) {
  const place = board.places.get(blast.at)!
  const seed = seedOf(`blast>${blast.at}`)
  const live = useRef<LiveAttack>({ strength: 0, from: place, to: place })
  const fire = useRef<Mesh<PlaneGeometry, ShaderMaterial>>(null)
  const uniforms = useMemo(() => ({ uAge: { value: 0 }, uHeat: { value: 0 } }), [])

  useFrame(({ camera, size }) => {
    const now = activeBlasts(EVENTS, clock.time).find((b) => b.blast === blast)
    live.current.strength = now?.strength ?? 0
    live.current.blastAge = now?.age
    live.current.from = live.current.to = place
    const mesh = fire.current!
    mesh.visible = !!now && now.age < 16
    if (!now || !mesh.visible) return
    const U = effectUnit(worldPerPixel(camera as PerspectiveCamera, place, size.height))
    const { bloom, spread } = blastLook(now.age)
    mesh.material.uniforms.uAge.value = now.age
    mesh.material.uniforms.uHeat.value = bloom
    mesh.quaternion.copy(camera.quaternion)
    mesh.position.set(place.x + spread * U * 0.25, place.y + U * (0.9 + spread * 1.6), place.z - U * 0.85)
    mesh.scale.setScalar(U * (2 + 3.6 * bloom + spread))
  })

  return (
    <>
      <Impact live={live} kind={EXPLOSION} fire="#ff8a2a" seed={seed} />
      <mesh ref={fire} renderOrder={5.5} visible={false}>
        <planeGeometry />
        <shaderMaterial uniforms={uniforms} transparent depthWrite={false} toneMapped={false}
          vertexShader="varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}"
          fragmentShader={FIRE} />
      </mesh>
    </>
  )
}
