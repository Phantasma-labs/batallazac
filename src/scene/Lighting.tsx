import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Object3D, type DirectionalLight, type HemisphereLight } from 'three'
import { clock } from '../timeline/clock'
import { daylight } from './daylight'
import { useFramedPoints } from '../camera/framing'
import { EAST_CROP, REFERENCE_ASPECT, lockedRig, viewGroundZ, wideShot } from '../camera/locked'
import { cropEast, rimOf, type Bounds } from '../camera/math'
import { SPOT_TILT_DEG, spotRig } from './spot'

// Keep the static pool and its cached shadows as a soft fill beneath the moving sun.
const SPOT = { color: '#fff5eb', onGround: 0.52 }
/**
 * Shadows: a variance shadow map, blurred a little. `intensity` < 1 keeps them from going black. The map is rendered
 * once, so 4096 costs memory, not frame time; `radius` is in map texels, so a smaller one is a crisper edge.
 */
const SHADOW = { mapSize: 4096, intensity: 0.9, radius: 1.5, blurSamples: 16, bias: -0.0005, normalBias: 0.4 }

/**
 * A spot light from the north (52 degrees above the horizon), centred on the middle of the ground the opening view
 * shows, with a wide soft cone: brightest in the middle of the screen, easing off toward its corners (a vignette).
 * The moving key and cool sky share a clock with the soft footprints.
 */
export function Lighting({ bounds }: { bounds: Bounds | null }) {
  const sun = useRef<DirectionalLight>(null)
  const sky = useRef<HemisphereLight>(null)
  useFrame(() => {
    if (!sun.current || !sky.current) return
    const light = daylight(clock.time)
    sun.current.position.copy(light.direction)
    sun.current.color.copy(light.sun)
    sun.current.intensity = light.intensity
    sky.current.color.copy(light.sky)
  })
  const mustSee = useFramedPoints()
  const rig = useMemo(() => {
    if (!bounds) return null
    const view = cropEast(bounds, EAST_CROP)
    const tripod = lockedRig(view, mustSee).position
    const shot = wideShot(view, tripod, REFERENCE_ASPECT, mustSee)
    // Perspective packs the far part of the board into the top of the screen, so the middle of the screen is not the
    // middle of the ground it shows: aim at the middle of the ground between the top and the bottom edge instead.
    const { far, near } = viewGroundZ(tripod, shot, rimOf(view))
    return spotRig(view, { x: shot.target.x, z: (far + near) / 2 })
  }, [bounds, mustSee])
  // A spot light aims at a node that has to be in the scene for its position to count.
  const target = useMemo(() => new Object3D(), [])
  if (rig) target.position.set(rig.target.x, rig.target.y, rig.target.z)

  // The shadow map is rendered once (when the light and the ground are in the scene) instead of every frame: nothing that casts a
  // shadow moves.
  const shadowMap = useThree((s) => s.gl.shadowMap)
  useEffect(() => {
    if (!rig) return
    shadowMap.autoUpdate = false
    shadowMap.needsUpdate = true
  }, [shadowMap, rig])

  return (
    <>
      <hemisphereLight ref={sky} groundColor="#88765e" intensity={0.62} />
      <directionalLight ref={sun} />
      {rig && (
        <>
          <primitive object={target} />
          <spotLight
            position={[rig.position.x, rig.position.y, rig.position.z]}
            target={target}
            angle={rig.angle}
            penumbra={rig.penumbra}
            decay={0}
            intensity={SPOT.onGround / Math.cos((SPOT_TILT_DEG * Math.PI) / 180)}
            color={SPOT.color}
            castShadow
            shadow-mapSize={[SHADOW.mapSize, SHADOW.mapSize]}
            shadow-intensity={SHADOW.intensity}
            shadow-radius={SHADOW.radius}
            shadow-blurSamples={SHADOW.blurSamples}
            shadow-bias={SHADOW.bias}
            shadow-normalBias={SHADOW.normalBias}
            shadow-focus={rig.shadowFocus}
            shadow-camera-near={rig.near}
            shadow-camera-far={rig.far}
          />
        </>
      )}
    </>
  )
}
