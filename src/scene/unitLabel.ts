import { labelCenter, type LabelSpec } from './labels'

/** A box on the ground plane, in world x and z. */
export type Rect = { x0: number; x1: number; z0: number; z1: number }

/** Area two boxes share. */
export function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)
  const h = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)
  return w > 0 && h > 0 ? w * h : 0
}

/**
 * Where each place name lies on the ground, as a box with a margin round it (see `labels.ts`: the text hangs below its pin, shifted
 * and raised as its spec says, `cap` is the height of its capitals, the small line above doubles the block). Estimated from the letters, not measured: it
 * only has to tell a unit label which side of a force to go to.
 */
export function keepOutRects(labels: readonly LabelSpec[], places: ReadonlyMap<string, { x: number; z: number }>, margin = 8): Rect[] {
  const out: Rect[] = []
  for (const spec of labels) {
    const at = places.get(spec.id)
    if (!at) continue
    const block = spec.cap * (spec.kicker ? 1.9 : 1)
    const c = labelCenter(at, block, spec.shift, spec.rise)
    const halfW = (spec.name.length * spec.cap * (1 + spec.tracking * 1.47)) / 2 + margin
    const halfH = block / 2 + margin
    out.push({ x0: c.x - halfW, x1: c.x + halfW, z0: c.z - halfH, z1: c.z + halfH })
  }
  return out
}

const chip: Rect = { x0: 0, x1: 0, z0: 0, z1: 0 }

/** Reserve the controls and already placed chips in canvas pixels, once per frame. */
export function labelLayout(width: number, height: number, forces = new Map<string, Rect>(), subtitle = false) {
  const scale = Math.max(1, Math.min(2, 1 + (height - 768) * 0.0008, 1 + (width - 1344) * 0.00045))
  const used: Rect[] = []
  return {
    blocked(x: number, y: number, half: number, owner?: string) {
      if (x - half < 5 || x + half > width - 5 || y < 52 * scale + 13 || y > height - 16) return true
      if (subtitle && y < 154 * scale + 13 && Math.abs(x - width / 2) < Math.min(width * 0.3, 380 * scale) + half) return true
      if (y > height - 113 * scale - 13 && (x - half < 280 * scale || Math.abs(x - width / 2) < 165 * scale + half)) return true
      for (const [id, r] of forces) {
        if (id !== owner && x + half > r.x0 && x - half < r.x1 && y > r.z0 && y < r.z1) return true
      }
      return used.some((r) => x + half > r.x0 && x - half < r.x1 && y > r.z0 && y < r.z1)
    },
    formation(id: string, x: number, y: number) {
      const radius = height * 0.065
      forces.set(id, { x0: x - radius, x1: x + radius, z0: y - radius, z1: y + radius })
    },
    reserve(x: number, y: number, half: number) {
      used.push({ x0: x - half - 5, x1: x + half + 5, z0: y - 26, z1: y + 26 })
    },
  }
}

let frame = -1
// Keep each unit's last projection until its own frame callback updates it.
const formations = new Map<string, Rect>()
let layout: ReturnType<typeof labelLayout>
export function screenLabels(time: number, width: number, height: number, subtitle = false) {
  if (frame !== time) {
    frame = time
    layout = labelLayout(width, height, formations, subtitle)
  }
  return layout
}

/**
 * The centre of a unit's label chip (`halfW` x `halfH` world units) round a force that covers `box`: under it, above it, or
 * beside it, whichever lies over the least place name (the first of these wins a tie, so the usual place is under the force).
 * Written into `out`.
 */
export function pickLabelSpot(box: Rect, halfW: number, halfH: number, keepOut: readonly Rect[], out: { x: number; z: number }, gap = 6,
  blocked?: (x: number, z: number) => boolean): { x: number; z: number } {
  const cx = (box.x0 + box.x1) / 2
  const cz = (box.z0 + box.z1) / 2
  const below = box.z1 + halfH + gap
  const above = box.z0 - halfH - gap
  const right = box.x1 + halfW * 0.4
  const left = box.x0 - halfW * 0.4
  // The candidates, in order of preference: under, above, under to either side, above to either side, beside.
  let best = Infinity
  for (let i = 0; i < 8; i++) {
    const x = i === 0 || i === 1 ? cx : i === 2 || i === 4 ? right : i === 3 || i === 5 ? left : i === 6 ? box.x1 + halfW + gap : box.x0 - halfW - gap
    const z = i === 0 ? below : i === 1 ? above : i === 2 || i === 3 ? below : i === 4 || i === 5 ? above : cz
    let lost = blocked?.(x, z) ? Infinity : 0
    chip.x0 = x - halfW
    chip.x1 = x + halfW
    chip.z0 = z - halfH
    chip.z1 = z + halfH
    for (const k of keepOut) lost += overlapArea(chip, k)
    if (i === 0 || lost < best) {
      best = lost
      out.x = x
      out.z = z
    }
    if (best === 0) break
  }
  return out
}
