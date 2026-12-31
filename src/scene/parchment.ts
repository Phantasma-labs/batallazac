import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RepeatWrapping, type MeshStandardMaterial } from 'three'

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
  float fibre = texture2D(paperTile, vPaper.xz / vec2(245., 176.)).r - 0.5;
  float wash = texture2D(paperTile, vPaper.xz / 4700.).r - 0.5;
  float ink = 1. - smoothstep(0.04, 0.34, dot(diffuseColor.rgb, vec3(0.21, 0.72, 0.07)));
  float ridge = smoothstep(10., 41., vPaper.y);
  vec3 stock = mix(vec3(0.94, 0.91, 0.82), vec3(1.22, 1.09, 0.88), ridge);
  stock *= 1. + 0.32 * fibre + 0.26 * wash;
  // Cool the shaded scarps, keeping the tops pale and warm.
  stock *= mix(vec3(1.), vec3(0.66, 0.74, 0.82), vPaper.w);
  diffuseColor.rgb = diffuseColor.rgb * stock + ink * vec3(0.034, 0.019, 0.011);
`

/** Keep the original UVs, raised ink normal map and standard lighting. */
export function parchment(source: MeshStandardMaterial) {
  const material = source.clone()
  const tile = paperGrain()
  material.addEventListener('dispose', () => tile.dispose())
  material.onBeforeCompile = shader => {
    shader.uniforms.paperTile = { value: tile }
    shader.vertexShader = 'varying vec4 vPaper;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vPaper = vec4(position, smoothstep(0.015, 0.14, 1. - normal.y));',
    )
    shader.fragmentShader = 'uniform sampler2D paperTile; varying vec4 vPaper;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', pigment)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = 0.92 - 0.29 * ink + 0.1 * fibre;')
  }
  return material
}
