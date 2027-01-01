import { MeshStandardMaterial, RedFormat, RepeatWrapping, ShaderLib, SRGBColorSpace, Texture, type WebGLRenderer, type WebGLProgramParametersWithUniforms } from 'three'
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

it('uses the V04 illustration without changing the source material or embossing V01 ink', () => {
  const original = new MeshStandardMaterial({ map: new Texture(), normalMap: new Texture() })
  const expedition = new Texture()
  const paper = parchment(original, expedition)
  expect(paper).not.toBe(original)
  expect(paper.map).toBe(expedition)
  expect(original.map).not.toBe(expedition)
  expect(paper.normalMap).toBeNull()
  expect(original.normalMap).not.toBeNull()
  const shader = { ...ShaderLib.standard, uniforms: {} } as WebGLProgramParametersWithUniforms
  paper.onBeforeCompile(shader, {} as WebGLRenderer)
  expect(shader.vertexShader).toContain('vPaper =')
  expect(shader.fragmentShader).toContain('float ink =')
  expect(shader.fragmentShader).toContain('0.29 * ink')
  expect(expedition.channel).toBe(1)
  expect(expedition.flipY).toBe(false)
  expect(expedition.colorSpace).toBe(SRGBColorSpace)
  expect(shader.uniforms.paperTile.value).toBeDefined()
})
