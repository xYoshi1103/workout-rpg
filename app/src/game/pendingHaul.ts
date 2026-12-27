import type { GoalHitData } from '../ui/GoalHit'
import type { OreBag } from './mine'
import type { PersonalRecord } from './pr'

/** Was ein Satz gebracht hat. Gezeigt wird es erst, wenn die Übung vorbei ist. */
export interface PendingSet {
  setId: number
  /** Schläge auf den Riesenblock durch diesen Satz */
  hits: number
  ores: OreBag
  vein: boolean
  prs: PersonalRecord[]
  bigMoment: boolean
  xp: number
  xpBefore: number
  xpAfter: number
  goal?: GoalHitData
}

export interface PendingGroup {
  workoutId: number
  exerciseId: string
  /** Beginn der Sammlung (ms). Sätze der Übung ab hier sind noch nicht gezeigt. */
  since: number
  sets: PendingSet[]
}

const KEY = 'offene-ausbeute'
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * Die noch nicht gezeigte Ausbeute der laufenden Übung. Liegt auch im Gerätespeicher: Handys beenden
 * die App gern in der Satzpause, dann soll am Ende trotzdem alles aus dem Block kommen.
 * Hier steht nur, was noch gezeigt wird. Abgerechnet wird immer aus den Sätzen in der Datenbank.
 */
export function pendingHaul(store: Store | undefined) {
  let group: PendingGroup | null | undefined
  const save = () => {
    try {
      if (group) store?.setItem(KEY, JSON.stringify(group))
      else store?.removeItem(KEY)
    } catch { /* voller oder gesperrter Speicher: dann gilt es nur bis zum Schließen der App */ }
  }
  const read = (): PendingGroup | null => {
    if (group === undefined) {
      try {
        const raw = JSON.parse(store?.getItem(KEY) ?? 'null') as PendingGroup | null
        group = raw && Array.isArray(raw.sets) && typeof raw.since === 'number' ? raw : null
      } catch { group = null }
    }
    return group ?? null
  }
  return {
    /** Offene Sammlung dieses Workouts. Reste aus einem früheren zählen nicht. */
    get(workoutId: number, startedAt: number): PendingGroup | null {
      const g = read()
      return g && g.workoutId === workoutId && g.since >= startedAt ? g : null
    },
    set(g: PendingGroup) { group = g; save() },
    clear() { group = null; save() },
  }
}

/** Gehört der Satz zur Sammlung, die noch nicht gezeigt wurde? */
export const isPending = (g: PendingGroup | null, s: { exerciseId: string; loggedAt: number }) =>
  !!g && s.exerciseId === g.exerciseId && s.loggedAt >= g.since
