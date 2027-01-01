import { useLoader } from '@react-three/fiber'
import { TextureLoader } from 'three'
import { useGLTF } from '@react-three/drei'
import { reliefFloor } from './relief'
import { DRACO_PATH, EXPEDITION, FLOOR } from './sceneAssets'

useLoader.preload(TextureLoader, EXPEDITION)

export function useFloor() {
  return reliefFloor(useGLTF(FLOOR.model, DRACO_PATH).scene, useLoader(TextureLoader, EXPEDITION))
}
