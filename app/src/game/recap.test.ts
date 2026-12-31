import { describe, expect, it } from 'vitest'
import type { PhotoRecord, Pose, SetRecord, WorkoutRecord } from '../db/types'
import { programOf, slotsOf } from './program'
import { openRecaps, recapBody, recapOf, recapPhotos } from './recap'

const DAY = 86400000, RUN = 1000 * DAY, ID = '10w-plus'
const slots = slotsOf(programOf(ID))
const half = slots.filter((s) => s.week <= 5).length
const workout = (slot: number, extra: Partial<WorkoutRecord> = {}): WorkoutRecord => {
  const startedAt = RUN + slots[slot].offset * DAY
  return { id: slot + 1, startedAt, endedAt: startedAt + 3600e3, session: 'x', exerciseIds: [], counted: true, program: { run: RUN, slot, id: ID }, ...extra }
}
const upTo = (n: number) => Array.from({ length: n }, (_, i) => workout(i))
const set = (w: WorkoutRecord, exerciseId: string, weightKg: number, reps: number): SetRecord => ({ workoutId: w.id!, exerciseId, loggedAt: w.startedAt + 1000, warmup: false, weightKg, reps })

describe('Wann es einen Rückblick gibt', () => {
  it('Halbzeit erst, wenn alle Trainings bis Woche 5 fertig sind', () => {
    expect(openRecaps(upTo(half - 1))).toEqual([])
    expect(openRecaps(upTo(half))).toMatchObject([{ run: RUN, id: ID, kind: 'half', at: workout(half - 1).endedAt }])
  })
  it('eine Lücke oder ein nicht gezähltes Training reicht nicht', () => {
    expect(openRecaps(upTo(half + 3).filter((_, i) => i !== 2))).toEqual([])
    expect(openRecaps([...upTo(half - 1), workout(half - 1, { counted: false })])).toEqual([])
    expect(openRecaps([...upTo(half - 1), workout(half - 1, { endedAt: undefined })])).toEqual([])
  })
  it('am Ende der ganze Plan zuerst', () => {
    expect(openRecaps(upTo(slots.length)).map((r) => r.kind)).toEqual(['full', 'half'])
  })
})

describe('Zahlen im Rückblick', () => {
  const all = upTo(slots.length)
  const early = workout(0, { id: 900, startedAt: RUN - 20 * DAY, endedAt: RUN - 20 * DAY + 1, program: undefined })
  const sets = [
    set(early, 'kniebeuge', 60, 8),
    set(all[0], 'kniebeuge', 50, 10), set(all[4], 'kniebeuge', 55, 10), set(all[40], 'kniebeuge', 70, 8),
    set(all[0], 'seitheben', 8, 12), set(all[40], 'seitheben', 10, 12),
    set(all[1], 'plank', 0, 30),
    set(all[1], 'kreuzheben', 100, 5),
    { ...set(all[0], 'kniebeuge', 200, 1), warmup: true },
  ]
  it('zählt nur Trainings des Plans, bis zur gefragten Woche', () => {
    const full = recapOf([early, ...all], sets, RUN, 'full')!
    expect(full).toMatchObject({ weeks: 10, of: 10, workouts: slots.length, sets: 7, minutes: slots.length * 60 })
    expect(full.volumeKg).toBe(500 + 550 + 560 + 96 + 120 + 500)
    expect(full.firstWeekKg).toBe(500 + 96 + 500)
    const mid = recapOf([early, ...all], sets, RUN, 'half')!
    expect(mid).toMatchObject({ weeks: 5, of: 10, workouts: half })
    expect(mid.gains).toMatchObject([{ id: 'kniebeuge', from: 50, to: 55 }])
  })
  it('Steigerungen ab dem ersten Training im Plan, große Übungen zuerst', () => {
    expect(recapOf([early, ...all], sets, RUN, 'full')!.gains.map((g) => [g.id, g.from, g.to])).toEqual([['kniebeuge', 50, 70], ['seitheben', 8, 10]])
  })
  it('Rekorde nur, wenn es wirklich besser war als vor dem Plan', () => {
    const r = recapOf([early, ...all], sets, RUN, 'full')!
    expect(r.records).toBe(2)
    expect(r.recordLifts).toBe(2)
    expect(r.heaviest).toMatchObject({ exerciseId: 'kreuzheben', weightKg: 100 })
  })
  it('Bauchübungen verdrängen keine Grundübung', () => {
    const more = [...sets, set(all[1], 'russian-twist', 5, 10), set(all[40], 'russian-twist', 17.5, 10)]
    expect(recapOf([early, ...all], more, RUN, 'full')!.gains.map((g) => g.id)).toEqual(['kniebeuge', 'russian-twist', 'seitheben'])
  })
  it('unbekannter Durchgang: nichts', () => expect(recapOf(all, sets, 5, 'full')).toBeNull())
  it('ein vergessenes Beenden verfälscht die Zeit nicht', () => {
    expect(recapOf([workout(0, { endedAt: RUN + 20 * 3600e3 })], [], RUN, 'full')!.minutes).toBe(180)
  })
})

describe('Fotos und Körperwerte', () => {
  const photo = (id: number, pose: Pose, day: number) => ({ id, pose, takenAt: RUN + day * DAY }) as PhotoRecord
  const pick = (list: PhotoRecord[]) => { const p = recapPhotos(list, RUN, RUN + 68 * DAY); return p && [p.before.id, p.after?.id] }
  it('nimmt das erste und das letzte Foto derselben Ansicht', () => {
    expect(pick([photo(1, 'front', 0), photo(2, 'front', 30), photo(3, 'front', 69), photo(4, 'side', 0), photo(5, 'side', 69)])).toEqual([1, 3])
    expect(pick([photo(1, 'front', 0), photo(4, 'side', 0), photo(5, 'side', 69)])).toEqual([4, 5])
  })
  it('nur ein Foto, keins oder eins aus einer anderen Zeit', () => {
    expect(pick([photo(1, 'front', 0)])).toEqual([1, undefined])
    expect(pick([photo(1, 'front', 0), photo(2, 'front', 3)])).toEqual([1, undefined])
    expect(pick([photo(1, 'front', -90)])).toBeNull()
  })
  it('Körperwerte nur mit Messung am Anfang und am Ende', () => {
    expect(recapBody([{ day: 0, weightKg: 80, waistCm: 90 }, { day: 68, weightKg: 81 }], 1, 68)).toEqual({ weightKg: expect.closeTo(1), waistCm: null })
    expect(recapBody([], 1, 68)).toEqual({ weightKg: null, waistCm: null })
  })
})
