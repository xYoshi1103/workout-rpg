import { getExercise } from '../config/exercises'
import { trainsOf, type MuscleId } from '../config/muscles'

export type Heat = 'hot' | 'warm'
export interface BodyMap {
  side: 'front' | 'back'
  crop: 'upper' | 'legs'
  heat: Partial<Record<MuscleId, Heat>>
}

/** Welches Körperbild gezeigt wird. Beine gibt es nur von vorn. */
export type BodyView = 'front' | 'back' | 'legs'
export const bodyView = (map: BodyMap): BodyView => (map.crop === 'legs' ? 'legs' : map.side)

/** Trainiert die Übung nur Muskeln, die auf den Körperbildern nicht zu sehen sind (Po, Beinrückseite)? */
export const hiddenInPicture = (map: BodyMap) => {
  const hot = Object.keys(map.heat).filter((m) => map.heat[m as MuscleId] === 'hot')
  return map.crop === 'legs' && hot.length > 0 && hot.every((m) => m === 'hams' || m === 'po')
}

const LEGS: MuscleId[] = ['quads', 'hams', 'po', 'waden']
/** Muskeln, die man nur von hinten sieht */
const BACK: MuscleId[] = ['ruecken', 'hams', 'po']
const FRONT: MuscleId[] = ['brust', 'bizeps', 'quads', 'bauch']

/** Welche Muskeln leuchten und von wo man die Figur am besten sieht. */
export function bodyMap(ids: readonly string[], setsOf: (id: string) => number = () => 1): BodyMap {
  const sum = new Map<MuscleId, number>()
  const heat: BodyMap['heat'] = {}
  let runs = 0
  for (const id of ids) {
    const e = getExercise(id)
    if (e.type === 'run') { runs++; continue }
    if (e.group === 'Mobility') continue
    const { main, side } = trainsOf(e)
    const n = setsOf(id)
    for (const m of main) { heat[m] = 'hot'; sum.set(m, (sum.get(m) ?? 0) + n) }
    for (const m of side ?? []) heat[m] ??= 'warm'
  }
  if (!sum.size && runs) return { side: 'front', crop: 'legs', heat: { quads: 'hot', waden: 'hot' } }
  const total = (list: MuscleId[]) => list.reduce((a, m) => a + (sum.get(m) ?? 0), 0)
  const legs = total(LEGS)
  const all = [...sum.values()].reduce((a, b) => a + b, 0)
  const crop = legs > all / 2 ? 'legs' : 'upper'
  const seen = (list: MuscleId[]) => total(list.filter((m) => LEGS.includes(m) === (crop === 'legs')))
  return { side: seen(BACK) > seen(FRONT) ? 'back' : 'front', crop, heat }
}
