import { BokehMaterial, ShaderPass, type DepthOfFieldEffect } from 'postprocessing'

/**
 * The composer's input and intermediate targets have only mip level zero.
 * Implicit LOD needs screen derivatives, which can make drivers execute the
 * entire 64-tap blur even in the in-focus branch. Specify that same level
 * explicitly, leaving the CoC, sample positions and weights unchanged.
 */
export function optimizeBokeh(effect: DepthOfFieldEffect) {
  // Find the installed passes by type, without relying on private field names.
  for (const pass of Object.values(effect)) {
    if (!(pass instanceof ShaderPass)) continue
    const material = pass.fullscreenMaterial
    if (!(material instanceof BokehMaterial)) continue
    const source = material.fragmentShader
    const optimized = source.replace(/texture2D\(\s*inputBuffer\s*,\s*(vUv|uv)\s*\)/g, 'textureLod(inputBuffer, $1, 0.0)')
    if (optimized === source) continue
    material.fragmentShader = optimized
    material.needsUpdate = true
  }
}
