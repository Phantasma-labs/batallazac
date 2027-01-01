import { useMemo } from 'react'
import type { Object3D } from 'three'
import { heightFieldOf, type HeightField } from './heightField'
import { useFloor } from './useFloor'

const cache = new WeakMap<Object3D, HeightField>()

/** The floor's height field, built once (a few tens of milliseconds) and shared by every formation and trail. */
export function useHeightField(): HeightField {
  const scene = useFloor()
  return useMemo(() => {
    let field = cache.get(scene)
    if (!field) {
      field = heightFieldOf(scene)
      cache.set(scene, field)
    }
    return field
  }, [scene])
}
