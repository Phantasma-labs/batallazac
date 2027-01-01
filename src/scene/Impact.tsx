import { fx } from '../timeline/fxTime'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, type MutableRefObject } from 'react'
import { Color, Group, Mesh, PlaneGeometry, SpriteMaterial, type PerspectiveCamera, type Vector4 } from 'three'
import { SMOKE_VARIANTS, flashTexture, glowTexture, smokeTexture } from './effectTextures'
import { GROUND_RADIUS, groundBurstMaterial } from './groundBurstGlow'
import { useHeightMap } from './heightMap'
import { useHeightField } from './useHeightField'
import { debrisPool } from './debris'
import { EXPLOSION, WIND, effectUnit, flashLevel, flicker, hash01, muzzleLevel, plumeTiming, puffAt, puffLook, ringLook, shellAt, type ImpactKind } from './impactEffect'
import { worldPerPixel } from './screenScale'
import { soft } from './softSprite'
import type { LiveAttack } from './Tracers'

/** The smoke's tint: lit orange from inside while the fire is under it, a charcoal grey once it has cooled (linear colour; the texture is neutral). */
const LIT_SMOKE = new Color(1.1, 0.32, 0.055)
const COOL_SMOKE = new Color(0.31, 0.285, 0.26)
const scratch = new Color()

/**
 * Fire and smoke where an attack lands, looping while the attack is on and scaled by its fade: a plume of layered smoke
 * (lit orange from inside near the fire, dark blue-grey as it climbs) blown downwind on a steady north-east wind, a bright
 * flickering fire core with a flash for every shell on the beat of the tracers, a soot patch on the ground under it with
 * a ring of dust racing out from each landing, and for artillery a muzzle flash at the attacker. Sizes are a fixed share
 * of the screen (kept between a floor and a ceiling), so the burst reads at any zoom. The smoke sits a little behind the
 * target so the units at the fire stay in front of it.
 */
export function Impact({ live, kind, fire, seed }: { live: MutableRefObject<LiveAttack>; kind: ImpactKind; fire: string; seed: number }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const height = useThree((s) => s.size.height)
  const heights = useHeightMap()
  const terrain = useHeightField()
  const parts = useMemo(() => {
    const root = new Group()
    const debris = kind === EXPLOSION ? debrisPool(1, true, seed) : kind.tracers ? debrisPool(kind.shells, false, seed) : null
    if (debris) root.add(debris.mesh)
    const geometry = new PlaneGeometry(2, 2, 28, 28)
    geometry.rotateX(-Math.PI / 2)
    const material = groundBurstMaterial(fire, heights)
    const ground = new Mesh(geometry, material)
    ground.renderOrder = 3
    ground.frustumCulled = false
    const smoke = Array.from({ length: kind.puffs }, (_, i) => soft(smokeTexture(i % SMOKE_VARIANTS), 5))
    const core = soft(glowTexture(), 6)
    const flashes = Array.from({ length: kind.shells }, () => soft(flashTexture(), 7))
    const muzzle = soft(flashTexture(), 7)
    const exhaust = Array.from({ length: kind.tracers ? kind.shells : 0 }, (_, i) => soft(smokeTexture(i), 5))
    for (const puff of exhaust) root.add(puff.sprite)
    root.add(ground, ...smoke.map((s) => s.sprite), core.sprite, ...flashes.map((s) => s.sprite), muzzle.sprite)
    return { root, ground, material, geometry, smoke, core, flashes, muzzle, exhaust, debris }
  }, [kind, fire, heights, seed])
  useEffect(
    () => () => {
      parts.geometry.dispose()
      parts.debris?.dispose()
      parts.material.dispose()
      for (const s of [...parts.smoke, parts.core, ...parts.flashes, parts.muzzle, ...parts.exhaust]) s.sprite.material.dispose()
    },
    [parts],
  )

  useFrame((state) => {
    const { root, ground, material, smoke, core, flashes, muzzle } = parts
    const { strength, from, to } = live.current
    root.visible = strength > 0
    if (strength <= 0) return
    const { time, rise, blast } = plumeTiming(live.current.blastAge, fx.time)
    const wpp = worldPerPixel(camera, to, height)
    const show = Math.min(strength * 2, 1)
    // The burst grows to its full size as the attack fades in and shrinks as it fades out.
    const P = kind.plume * (0.6 + 0.4 * show)
    const U = effectUnit(wpp)
    const fl = flicker(time, seed)

    // Ground: soot, firelight and rings.
    ground.position.set(0, 0, 0)
    material.uniforms.uCenter.value.set(to.x, to.z)
    material.uniforms.uScale.value = U * GROUND_RADIUS * P
    material.uniforms.uStrength.value = show * Math.min(1, rise * 12)
    material.uniforms.uCore.value = blast ? blast.bloom * 3 + 0.12 : fl
    const rings = material.uniforms.uRing.value as Vector4[]
    const levels = material.uniforms.uLevel.value as number[]

    // The smoke is born a little north of the target (behind the units, seen from the south).
    const baseX = to.x, baseZ = to.z - 0.3 * U * P

    // Fire core: a bright, flickering heart under the plume.
    core.sprite.visible = !blast || blast.spread > 0.3
    core.sprite.position.set(baseX + 0.05 * U, to.y + 0.43 * U * P, baseZ + 0.1 * U)
    core.sprite.scale.setScalar((blast ? 0.94 : 0.88) * U * P * fl)
    core.push.value = 3
    ;(core.sprite.material as SpriteMaterial).opacity = show * (blast ? 0.45 * rise : 0.4 + 0.22 * fl)

    let muzzleBright = 0
    let muzzleShell = 0
    if (blast) parts.debris?.burst(to, U, time / 2.15, 0, terrain)
    for (let k = 0; k < kind.shells; k++) {
      const sh = shellAt(kind, k, time, seed)
      const level = flashLevel(sh.since) * (blast ? 0.24 * rise : 1)
      const f = flashes[k]
      f.sprite.visible = level > 0.02
      if (f.sprite.visible) {
        const scatter = kind.tracers ? U : U * P
        f.sprite.position.set(to.x + sh.scatter.x * scatter, to.y + U * 0.38 * P, to.z + sh.scatter.z * scatter)
        f.sprite.scale.setScalar(U * kind.flash * 2.5 * P * (1.35 - 0.35 * level))
        f.push.value = 10
        const m = f.sprite.material as SpriteMaterial
        m.opacity = Math.min(level * 1.3, 1) * show
        m.rotation = hash01(sh.cycle * 3.3 + k) * Math.PI * 2
      }
      const ring = blast && k === 0 ? { spread: blast.spread, alpha: blast.ring } : kind.tracers ? ringLook(sh.since) : { spread: 0, alpha: 0 }
      const offset = blast ? 0 : kind.tracers ? 1 / P : 1
      rings[k].set(ring.spread, ring.alpha, sh.scatter.x * offset, sh.scatter.z * offset)
      levels[k] = blast ? 0 : level
      if (kind.tracers) {
        const x = to.x + sh.scatter.x * U, z = to.z + sh.scatter.z * U
        parts.debris?.burst({ x, y: terrain(x, z), z }, U * 0.36, sh.since / 0.72, sh.cycle + k, terrain)
        const puff = parts.exhaust[k].sprite
        const guns = live.current.muzzles
        const origin = guns?.length ? guns[k % guns.length] : from
        const t = sh.phase / 0.86
        puff.visible = t < 1
        if (puff.visible) {
          const direction = Math.atan2(to.z - origin.z, to.x - origin.x)
          const reach = U * (0.16 + 0.8 * Math.sqrt(t))
          puff.position.set(origin.x + Math.cos(direction) * reach, origin.y + U * t * 0.65, origin.z + Math.sin(direction) * reach)
          puff.scale.setScalar(U * (0.3 + 0.9 * t))
          puff.material.opacity = 0.75 * (1 - t) * show
          puff.material.rotation = seed + k + t
        }
        const ml = muzzleLevel(sh.phase)
        if (ml > muzzleBright) {
          muzzleBright = ml
          muzzleShell = k
        }
      }
    }

    parts.debris?.finish()
    muzzle.sprite.visible = kind.tracers && muzzleBright > 0.02
    if (muzzle.sprite.visible) {
      // The flash is at the mouth of the gun whose shell this is (the same gun the tracer leaves from), or at the attacker's place.
      const guns = live.current.muzzles
      const gun = guns && guns.length > 0 ? guns[muzzleShell % guns.length] : null
      if (gun) muzzle.sprite.position.set(gun.x, gun.y, gun.z)
      else muzzle.sprite.position.set(from.x, from.y + U * 0.35, from.z)
      muzzle.sprite.scale.setScalar(U * 1.6)
      muzzle.push.value = 4
      const m = muzzle.sprite.material as SpriteMaterial
      m.opacity = Math.min(muzzleBright * 1.2, 1) * show
      m.rotation = Math.floor(time * 6) * 1.7
    }

    for (let i = 0; i < kind.puffs; i++) {
      const p = puffAt(i, kind.puffs, time, seed, 3.8)
      const look = puffLook(p.age)
      const s = smoke[i]
      const alpha = Math.min(look.alpha * kind.smoke * 0.84, 0.86) * show * Math.sqrt(rise)
      s.sprite.visible = alpha > 0.01
      if (!s.sprite.visible) continue
      const x = baseX + rise * (p.r - 0.5) * kind.scatter * U * P * 0.9 + WIND.x * look.drift * U * P * rise
      const y = to.y + (0.3 + look.rise * rise) * U * P
      const z = baseZ + (p.r2 - 0.5) * kind.scatter * U * P * 0.9 + WIND.z * look.drift * U * P * rise * 0.62
      s.sprite.position.set(x, y, z)
      s.sprite.scale.setScalar(look.size * U * P * (0.52 + 0.42 * rise))
      s.push.value = Math.min(Math.max((y - to.y) * 0.8, 6), 40)
      const m = s.sprite.material as SpriteMaterial
      m.opacity = alpha
      m.rotation = (p.r - 0.5) * (0.8 + p.age * 1.4)
      m.color.copy(scratch.copy(COOL_SMOKE).lerp(LIT_SMOKE, look.warm * (blast ? blast.bloom : 0.6)))
    }
  })

  return <primitive object={parts.root} />
}
