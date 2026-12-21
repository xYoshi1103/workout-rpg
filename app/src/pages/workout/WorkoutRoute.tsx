import type { Settings } from '../../db/types'
import { useActiveWorkout } from '../../db/workouts'
import { ActiveWorkout } from './ActiveWorkout'
import { StartScreen } from './StartScreen'

/** Laeuft ein Workout, wird es fortgesetzt (auch nach App-Neustart), sonst Startauswahl. */
export function WorkoutRoute({ settings }: { settings: Settings }) {
  const active = useActiveWorkout()
  if (active === undefined) return null
  return active ? <ActiveWorkout key={active.id} workout={active} settings={settings} /> : <StartScreen settings={settings} />
}
