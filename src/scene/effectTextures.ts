import { CanvasTexture, SRGBColorSpace } from 'three'
import { hash01 } from './impactEffect'

const SIZE = 192

function canvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = c.height = SIZE
  return [c, c.getContext('2d')!]
}

function texture(c: HTMLCanvasElement): CanvasTexture {
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

const smokes: (CanvasTexture | undefined)[] = []
/** How many different smoke puffs there are: a plume of one repeated shape looks stamped. */
export const SMOKE_VARIANTS = 3

// Warp the painted lobes once per shared texture. Fine curls stay attached to
// their billow as the sprites rise and rotate, with no noise work per frame.
function curlSmoke(ctx: CanvasRenderingContext2D, seed: number) {
  const src = ctx.getImageData(0, 0, SIZE, SIZE).data
  const result = ctx.createImageData(SIZE, SIZE)
  const grid = Float32Array.from({ length: 4096 }, (_, i) => hash01(seed + i * 13.81) - 0.5)
  const noise = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y)
    const u = x - i, v = y - j
    const at = (k: number) => grid[(i + k * 64) & 4095] * (1 - u) + grid[(i + 1 + k * 64) & 4095] * u
    return at(j) * (1 - v) + at(j + 1) * v
  }
  const warp = (x: number, y: number) => 24 * noise(x / 15, y / 15) + 10 * noise(x / 6, y / 6) + 5 * noise(x / 3, y / 3)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const sx = Math.round(x + warp(x, y)), sy = Math.round(y + warp(y + 71, x))
      if (sx < 0 || sy < 0 || sx >= SIZE || sy >= SIZE) continue
      const from = (sx + sy * SIZE) * 4, to = (x + y * SIZE) * 4
      for (let k = 0; k < 4; k++) result.data[to + k] = src[from + k]
    }
  }
  ctx.putImageData(result, 0, 0)
}
/**
 * A billow of gunsmoke drawn like a painted cumulus: a cluster of round lobes with soft, feathered edges, lit from above
 * (pale top, dark belly). The colour is neutral: each puff is tinted when it is drawn (orange where the fire lights it from
 * inside, blue-grey once it has cooled). Three shapes from fixed seeds, drawn once and shared.
 */
export function smokeTexture(variant = 0): CanvasTexture {
  const known = smokes[variant % SMOKE_VARIANTS]
  if (known) return known
  const [c, ctx] = canvas()
  const mid = SIZE / 2
  const lobes = 72
  const seed = (variant % SMOKE_VARIANTS) * 41.3
  for (let i = 0; i < lobes; i++) {
    const a = hash01(seed + i * 3.7) * Math.PI * 2
    const r = Math.sqrt(hash01(seed + i * 9.1 + 1)) * SIZE * 0.25
    const x = mid + Math.cos(a) * r, y = mid + Math.sin(a) * r * 0.82
    const rad = SIZE * (0.038 + hash01(seed + i * 5.3 + 2) * 0.126) * (1 - (r / (SIZE * 0.25)) * 0.3)
    // Light every billow from above-left. Smaller lobes break up the silhouette.
    const g = ctx.createRadialGradient(x - rad * 0.29, y - rad * 0.36, 0, x, y, rad)
    g.addColorStop(0, 'rgba(255,245,231,0.95)')
    g.addColorStop(0.4, 'rgba(196,183,166,0.91)')
    g.addColorStop(0.73, 'rgba(79,72,70,0.78)')
    g.addColorStop(1, 'rgba(45,38,34,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, rad, 0, Math.PI * 2)
    ctx.fill()
  }
  // Shade it: pale on top, a dark belly, and a thin pale rim of light where the billows catch the sky.
  ctx.globalCompositeOperation = 'source-atop'
  ctx.globalAlpha = 0.26
  const shade = ctx.createLinearGradient(SIZE * 0.4, SIZE * 0.15, SIZE * 0.6, SIZE * 0.88)
  shade.addColorStop(0, 'rgb(255,250,244)')
  shade.addColorStop(0.5, 'rgb(190,182,176)')
  shade.addColorStop(1, 'rgb(96,90,86)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, SIZE, SIZE)
  curlSmoke(ctx, seed)
  smokes[variant % SMOKE_VARIANTS] = texture(c)
  return smokes[variant % SMOKE_VARIANTS]!
}

let flash: CanvasTexture | null = null
/** A muzzle or shell flash that reads on pale ground: an orange bloom with a white-hot heart and a few jagged rays. */
export function flashTexture(): CanvasTexture {
  if (flash) return flash
  const [c, ctx] = canvas()
  const mid = SIZE / 2
  ctx.translate(mid, mid)
  const rays = 9
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + hash01(i * 4.1) * 0.5
    const len = mid * (0.62 + hash01(i * 8.3) * 0.34)
    const w = 0.09 + hash01(i * 2.9) * 0.07
    const g = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len)
    g.addColorStop(0, 'rgba(255,214,110,0.95)')
    g.addColorStop(1, 'rgba(235,90,25,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(Math.cos(a - w) * 4, Math.sin(a - w) * 4)
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len)
    ctx.lineTo(Math.cos(a + w) * 4, Math.sin(a + w) * 4)
    ctx.closePath()
    ctx.fill()
  }
  const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, mid * 0.72)
  bloom.addColorStop(0, 'rgba(255,255,240,1)')
  bloom.addColorStop(0.22, 'rgba(255,226,130,0.98)')
  bloom.addColorStop(0.55, 'rgba(244,128,34,0.7)')
  bloom.addColorStop(1, 'rgba(210,60,18,0)')
  ctx.fillStyle = bloom
  ctx.beginPath()
  ctx.arc(0, 0, mid * 0.72, 0, Math.PI * 2)
  ctx.fill()
  flash = texture(c)
  return flash
}

let glow: CanvasTexture | null = null
/** A shell's fireball in flight: a round hot heart fading through orange to red at the edge. */
export function glowTexture(): CanvasTexture {
  if (glow) return glow
  const [c, ctx] = canvas()
  const mid = SIZE / 2
  const g = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid)
  g.addColorStop(0, 'rgba(255,255,236,1)')
  g.addColorStop(0.2, 'rgba(255,214,112,1)')
  g.addColorStop(0.5, 'rgba(240,112,28,0.8)')
  g.addColorStop(0.8, 'rgba(180,48,16,0.3)')
  g.addColorStop(1, 'rgba(120,30,10,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, SIZE, SIZE)
  glow = texture(c)
  return glow
}

let blob: CanvasTexture | null = null
/** A soft black blob: the shadow a shell throws on the ground. */
export function blobTexture(): CanvasTexture {
  if (blob) return blob
  const [c, ctx] = canvas()
  const mid = SIZE / 2
  const g = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid)
  g.addColorStop(0, 'rgba(0,0,0,0.9)')
  g.addColorStop(0.5, 'rgba(0,0,0,0.5)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, SIZE, SIZE)
  blob = texture(c)
  return blob
}
