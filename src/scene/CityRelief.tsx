import { CityAtmosphere } from './CityAtmosphere'
import { useBoard } from './useBoard'

/** The city is engraved into the floor. Only the blast has a raised layer. */
export function CityRelief() {
  const { places, groundY } = useBoard()
  return <CityAtmosphere centre={places.get('centro')!} ground={groundY} />
}
