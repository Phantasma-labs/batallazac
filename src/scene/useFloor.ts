import { useGLTF } from '@react-three/drei'
import { reliefFloor } from './relief'
import { DRACO_PATH, FLOOR } from './sceneAssets'

export function useFloor() {
  return reliefFloor(useGLTF(FLOOR.model, DRACO_PATH).scene)
}
