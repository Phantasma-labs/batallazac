import { useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo } from 'react'
import { AlwaysDepth, MeshStandardMaterial } from 'three'
import { CityAtmosphere } from './CityAtmosphere'
import { lightCity } from './cityBlast'
import { cityGeometry, streetDepth } from './city'
import { useBoard } from './useBoard'

export function CityRelief() {
  const { places, groundY } = useBoard()
  const centre = places.get('centro')!
  const heat = useMemo(() => ({ value: 0 }), [])
  const material = useMemo(() => {
    const surface = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })
    lightCity(surface, centre, heat)
    return surface
  }, [centre, heat])
  const geometry = useMemo(() => cityGeometry(groundY, centre), [groundY, centre])
  const depth = useMemo(() => streetDepth(groundY, centre), [groundY, centre])
  const shadows = useThree(s => s.gl.shadowMap)
  useLayoutEffect(() => {
    shadows.needsUpdate = true
    return () => { geometry.dispose(); depth.dispose(); material.dispose() }
  }, [geometry, depth, material, shadows])
  return (
    <>
      <mesh geometry={geometry} material={material} castShadow receiveShadow raycast={() => null} />
      <CityAtmosphere centre={centre} ground={groundY} heat={heat} />
      <mesh geometry={depth} renderOrder={2} raycast={() => null}>
        <meshBasicMaterial colorWrite={false} depthFunc={AlwaysDepth} />
      </mesh>
    </>
  )
}
