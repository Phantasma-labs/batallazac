import { GroundLabel } from './GroundLabel'
import { LABELS } from './labels'
import { PINS } from './places'
import { useBoard } from './useBoard'

/**
 * The six named places: each name lies on the ground at the place's own spot (`GroundLabel`). There is no marker on the
 * terrain, only the lettering. Nothing here takes the pointer.
 */
export function Pins() {
  const { places, groundY } = useBoard()
  return (
    <>
      {PINS.map((pin) => {
        const at = places.get(pin.id)
        const spec = LABELS.find((l) => l.id === pin.id)
        if (!at || !spec) return null
        return <GroundLabel key={pin.id} spec={spec} at={at} ground={groundY} />
      })}
    </>
  )
}
