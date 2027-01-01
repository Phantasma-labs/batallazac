import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RepeatWrapping, SRGBColorSpace, type MeshStandardMaterial, type Texture } from 'three'

/** A repeatable, single-channel tile. The short horizontal correlation gives
 * fibres a slight grain. Mipmaps let them disappear in the opening shot. */
export function paperGrain() {
  const size = 256
  const data = new Uint8Array(size * size)
  let seed = 1914
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const sample = seed >>> 24
    data[i] = i % size ? (sample + data[i - 1]) / 2 : sample
  }
  const tile = new DataTexture(data, size, size, RedFormat)
  tile.wrapS = tile.wrapT = RepeatWrapping
  tile.generateMipmaps = true
  tile.minFilter = LinearMipmapLinearFilter
  tile.magFilter = LinearFilter
  tile.needsUpdate = true
  return tile
}

// Coordinates in baked floor units keep the paper fixed under a moving camera.
// Separate ink from stock by the original painting's linear luminance.
const pigment = `
  #include <map_fragment>
  float fibre = texture2D(paperTile, vPaper / vec2(245., 176.)).r - 0.5;
  float ink = 1. - smoothstep(.04, .36, diffuseColor.g);
  diffuseColor.rgb *= 1. + .15 * fibre;
`

/** Use the illustrated plate on the registered UV channel of the floor clone. */
export function parchment(source: MeshStandardMaterial, expedition: Texture) {
  expedition.channel = 1
  expedition.flipY = false
  expedition.colorSpace = SRGBColorSpace
  const material = source.clone()
  material.map = expedition
  material.normalMap = null
  const tile = paperGrain()
  material.addEventListener('dispose', () => tile.dispose())
  material.onBeforeCompile = shader => {
    shader.uniforms.paperTile = { value: tile }
    shader.vertexShader = 'varying vec2 vPaper;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vPaper = position.xz;',
    )
    shader.fragmentShader = 'uniform sampler2D paperTile; varying vec2 vPaper;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', pigment)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = 0.92 - 0.29 * ink + 0.1 * fibre;')
  }
  return material
}
