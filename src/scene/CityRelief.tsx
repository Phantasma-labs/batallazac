import { useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo } from 'react'
import { AlwaysDepth } from 'three'
import { cityGeometry, streetDepth } from './city'
import { useBoard } from './useBoard'

export function CityRelief() {
  const { places, groundY } = useBoard()
  const geometry = useMemo(() => cityGeometry(groundY, places.get('centro')!), [groundY, places])
  const depth = useMemo(() => streetDepth(groundY, places.get('centro')!), [groundY, places])
  const shadows = useThree(s => s.gl.shadowMap)
  useLayoutEffect(() => {
    shadows.needsUpdate = true
    return () => { geometry.dispose(); depth.dispose() }
  }, [geometry, depth, shadows])
  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow raycast={() => null}>
        <meshStandardMaterial vertexColors roughness={0.9} />
      </mesh>
      <mesh geometry={depth} renderOrder={1} raycast={() => null}>
        <meshBasicMaterial colorWrite={false} depthFunc={AlwaysDepth} />
      </mesh>
    </>
  )
}
