import { MeshStandardMaterial, RedFormat, RepeatWrapping, ShaderLib, Texture, type WebGLRenderer, type WebGLProgramParametersWithUniforms } from 'three'
import { expect, it } from 'vitest'
import { paperGrain, parchment } from './parchment'

it('uses repeatable, mipmapped grain with a 64 KiB base level', () => {
  const a = paperGrain(), b = paperGrain()
  expect(a.image.data!.byteLength).toBe(65536)
  expect(a.format).toBe(RedFormat)
  expect(a.wrapS).toBe(RepeatWrapping)
  expect(a.generateMipmaps).toBe(true)
  expect(a.image.data!.every((v, i) => v === b.image.data![i])).toBe(true)
  expect(new Set(a.image.data!).size).toBeGreaterThan(150)
})

it('adds paper and ink to the installed standard shader while preserving both maps', () => {
  const original = new MeshStandardMaterial({ map: new Texture(), normalMap: new Texture() })
  const paper = parchment(original)
  expect(paper).not.toBe(original)
  expect(paper.map).toBe(original.map)
  expect(paper.normalMap).toBe(original.normalMap)
  const shader = { ...ShaderLib.standard, uniforms: {} } as WebGLProgramParametersWithUniforms
  paper.onBeforeCompile(shader, {} as WebGLRenderer)
  expect(shader.vertexShader).toContain('vPaper =')
  expect(shader.fragmentShader).toContain('float ink =')
  expect(shader.fragmentShader).toContain('0.29 * ink')
  expect(shader.uniforms.paperTile.value).toBeDefined()
})
