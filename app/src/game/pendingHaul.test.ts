import { describe, expect, it } from 'vitest'
import { isPending, pendingHaul, type PendingGroup } from './pendingHaul'

const memory = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}
const group: PendingGroup = {
  workoutId: 7, exerciseId: 'bankdruecken', since: 1000,
  sets: [{ setId: 1, hits: 1, ores: { kohle: 5 }, vein: false, prs: [], bigMoment: false, xp: 10, xpBefore: 0, xpAfter: 10 }],
}

describe('offene Ausbeute', () => {
  it('uebersteht das Beenden der App', () => {
    const store = memory()
    pendingHaul(store).set(group)
    expect(pendingHaul(store).get(7, 900)).toEqual(group)
  })
  it('gilt nur fuer das laufende Workout', () => {
    const p = pendingHaul(memory())
    p.set(group)
    expect(p.get(8, 900)).toBeNull()
    expect(p.get(7, 2000)).toBeNull()
  })
  it('ist nach dem Zeigen weg und vertraegt kaputte Daten', () => {
    const store = memory()
    const p = pendingHaul(store)
    p.set(group)
    p.clear()
    expect(pendingHaul(store).get(7, 900)).toBeNull()
    store.setItem('offene-ausbeute', '{kaputt')
    expect(pendingHaul(store).get(7, 900)).toBeNull()
    expect(pendingHaul(undefined).get(7, 900)).toBeNull()
  })
  it('erkennt noch nicht gezeigte Saetze', () => {
    expect(isPending(group, { exerciseId: 'bankdruecken', loggedAt: 1000 })).toBe(true)
    expect(isPending(group, { exerciseId: 'bankdruecken', loggedAt: 999 })).toBe(false)
    expect(isPending(group, { exerciseId: 'rudern', loggedAt: 1500 })).toBe(false)
    expect(isPending(null, { exerciseId: 'rudern', loggedAt: 1500 })).toBe(false)
  })
})
