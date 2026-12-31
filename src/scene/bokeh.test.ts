import { BokehMaterial, DepthOfFieldEffect, ShaderPass } from 'postprocessing'
import { PerspectiveCamera } from 'three'
import { expect, it } from 'vitest'
import { optimizeBokeh } from './bokeh'

it('keeps both blur kernels intact and only changes the LOD of colour reads', () => {
  const effect = new DepthOfFieldEffect(new PerspectiveCamera(), { resolutionScale: 0.5 })
  const passes = Object.values(effect).filter((p): p is ShaderPass => p instanceof ShaderPass)
  const blur = passes.map(p => p.fullscreenMaterial).filter(m => m instanceof BokehMaterial)
  expect(blur).toHaveLength(4)
  const originals = blur.map(m => m.fragmentShader)
  optimizeBokeh(effect)
  const versions = blur.map(m => m.version)
  optimizeBokeh(effect)
  expect(blur.map(m => m.version)).toEqual(versions)
  blur.forEach((m, i) => {
    expect(m.fragmentShader).toContain('textureLod(inputBuffer')
    expect(m.fragmentShader).not.toContain('texture2D(inputBuffer')
    const restored = m.fragmentShader.replace(/textureLod\(inputBuffer, (\w+), 0\.0\)/g, 'texture2D(inputBuffer,$1)')
    expect(restored).toBe(originals[i])
  })
  effect.dispose()
})
