import { InstancedMesh, PlaneGeometry, ShaderMaterial } from 'three'
import type { HeightMap } from './heightMap'
import { BAR, EDGE } from './formation'
import { SPOT_TILT_DEG } from './spot'

/** A soft footprint per piece, sharing the formation's transforms and the terrain height texture. */
export function contactShadows(count: number, height: HeightMap) {
  const geometry = new PlaneGeometry(BAR.depth + 2 * EDGE + 10, BAR.len + 2 * EDGE + 10, 4, 6)
  geometry.rotateX(-Math.PI / 2)
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uHeight: { value: height.texture },
      uBox: { value: height.box },
      uOffset: { value: BAR.height * Math.tan(SPOT_TILT_DEG * Math.PI / 180) },
    },
    vertexShader: /* glsl */ `
      uniform sampler2D uHeight;
      uniform vec4 uBox;
      uniform float uOffset;
      varying vec2 vLocal;
      void main() {
        mat4 world = modelMatrix * instanceMatrix;
        vec2 p = (world * vec4(position, 1.0)).xz;
        p.y += uOffset * length(world[0].xyz);
        vec2 st = (p - uBox.xy) * vec2(uBox.z, -uBox.w);
        float y = texture2D(uHeight, st).r + 0.45;
        vLocal = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * viewMatrix * vec4(p.x, y, p.y, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vLocal;
      void main() {
        vec2 edge = abs(vLocal) - vec2(0.38, 0.53);
        float a = 1.0 - smoothstep(0.0, 0.47, length(max(edge, 0.0)));
        gl_FragColor = vec4(0.032, 0.016, 0.008, 0.52 * a);
      }
    `,
  })
  const shadows = new InstancedMesh(geometry, material, count)
  shadows.frustumCulled = false
  shadows.renderOrder = 4
  shadows.raycast = () => null
  return shadows
}
