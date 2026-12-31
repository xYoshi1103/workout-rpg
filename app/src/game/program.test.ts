import { describe, expect, it } from 'vitest'
import { EXERCISE_BY_ID } from '../config/exercises'
import { MUSCLES, TRAINS } from '../config/muscles'
import { CHOICES, PROGRAMS } from '../config/program'
import type { WorkoutRecord } from '../db/types'
import { muscleSets } from './setplan'
import { adviseSet, daysIn, exercisesOf, fullWeeks, inBudget, parseSets, planText, programOf, schedule, setsText, slotsOf, withSwaps } from './program'

const P = programOf()
const SLOTS = slotsOf(P)

describe('Programm', () => {
  it('alle Übungen gibt es, mit Muskeln und lesbaren Sätzen', () => {
    for (const p of PROGRAMS) for (const b of p.blocks) for (const list of Object.values(b.sessions)) {
      expect(new Set(list.map(([id]) => id)).size).toBe(list.length)
      for (const [id, sets] of list) {
        expect(EXERCISE_BY_ID[id], id).toBeDefined()
        expect(TRAINS[id], id).toBeDefined()
        for (const s of parseSets(sets)) {
          expect(s.rest).toBeGreaterThanOrEqual(60)
          expect(s.hi).toBeGreaterThanOrEqual(s.lo)
          expect(Number.isInteger(s.lo)).toBe(true)
        }
      }
    }
  })
  it('46 Einheiten: vier in Woche 1 bis 4, fünf ab Woche 5, Woche 6 beginnt mit Beinen', () => {
    expect(SLOTS).toHaveLength(4 * 4 + 6 * 5)
    expect(daysIn(P, 4)).toBe(4)
    expect(daysIn(P, 5)).toBe(5)
    expect(SLOTS.filter((s) => s.week === 1).map((s) => s.session)).toEqual(['Push', 'Pull', 'Push', 'Pull'])
    expect(SLOTS.filter((s) => s.week === 5).map((s) => s.session)).toEqual(['Push', 'Pull', 'Beine', 'Push', 'Pull'])
    expect(SLOTS.find((s) => s.week === 6)?.session).toBe('Beine')
    for (const s of SLOTS) expect(exercisesOf(P, s.week, s.session).length).toBeGreaterThan(5)
  })
  it('die alte Fassung steht nicht zur Auswahl, gilt aber weiter für Trainings ohne Kennung', () => {
    expect(CHOICES.map((p) => p.id)).toEqual(['10w-plus', 'ganzkoerper', 'ober-unter'])
    expect(new Set(CHOICES.map((p) => p.name)).size).toBe(3)
    expect(programOf().id).toBe('10w')
  })
  it('jeder Plan deckt alle Wochen ab und bleibt bei höchstens fünf Tagen, nie vier am Stück', () => {
    for (const p of PROGRAMS) {
      const slots = slotsOf(p), days = slots.map((x) => x.offset)
      for (let w = 1; w <= p.weeks; w++) {
        expect(p.blocks.filter((b) => w >= b.weeks[0] && w <= b.weeks[1]), `${p.id} ${w}`).toHaveLength(1)
        expect(daysIn(p, w)).toBeLessThanOrEqual(5)
      }
      for (const d of days) expect([d + 1, d + 2, d + 3].every((x) => days.includes(x))).toBe(false)
      for (const x of slots) expect(exercisesOf(p, x.week, x.session).length, `${p.id} ${x.session}`).toBeGreaterThan(5)
    }
  })
  it('Ganzkörper wechselt A und B, Ober- und Unterkörper beginnt jede Woche vorn, Woche 5 ist leichter', () => {
    const full = programOf('ganzkoerper'), half = programOf('ober-unter')
    expect(slotsOf(full).slice(0, 6).map((x) => x.session.slice(-1)).join('')).toBe('ABABAB')
    expect(slotsOf(half).filter((x) => x.week === 6).map((x) => x.session)).toEqual(['Oben A', 'Unten A', 'Oben B', 'Unten B'])
    const sets = (w: number) => exercisesOf(half, w, 'Unten A').reduce((a, x) => a + x.sets.length, 0)
    expect(sets(5)).toBeLessThan(sets(4))
  })
  /** Sätze je Muskel in einer Durchschnittswoche */
  const weekly = (id: string, from: number, to: number) => {
    const p = programOf(id), got = new Map<string, number>()
    for (const x of slotsOf(p).filter((y) => y.week >= from && y.week <= to).flatMap((y) => exercisesOf(p, y.week, y.session)))
      for (const [m, n] of muscleSets([{ id: x.id, sets: x.sets.length }])) got.set(m, (got.get(m) ?? 0) + n / (to - from + 1))
    return got
  }
  it('die neuen Pläne geben jedem Muskel genug und keinem zu viel', () => {
    for (const [id, last] of [['ganzkoerper', 8], ['ober-unter', 8], ['10w-plus', 10]] as const) {
      for (const [from, to] of [[1, 4], [6, last]]) {
        const got = weekly(id, from, to)
        for (const m of MUSCLES) {
          expect(got.get(m.id) ?? 0, `${id} ab ${from} ${m.id}`).toBeGreaterThanOrEqual(m.weekly * 0.7)
          expect(got.get(m.id) ?? 0, `${id} ab ${from} ${m.id}`).toBeLessThanOrEqual(20)
        }
      }
    }
  })
  it('die angepasste Version hat weniger Oberkörper und anfangs mehr für die Oberschenkelrückseite', () => {
    for (const [from, to] of [[1, 4], [6, 10]]) {
      const old = weekly('10w', from, to), now = weekly('10w-plus', from, to)
      for (const m of ['brust', 'ruecken', 'schultern', 'bizeps', 'trizeps']) expect(now.get(m)!, `${m} ab ${from}`).toBeLessThan(old.get(m)!)
    }
    expect(weekly('10w-plus', 1, 4).get('hams')!).toBeGreaterThan(weekly('10w', 1, 4).get('hams')!)
    expect(weekly('10w-plus', 1, 4).get('quads')!).toBeGreaterThanOrEqual(weekly('10w', 1, 4).get('quads')!)
    const plus = programOf('10w-plus')
    for (const x of slotsOf(plus)) {
      const list = exercisesOf(plus, x.week, x.session).map((e) => e.id)
      if (list.includes('kreuzheben')) expect(list[0]).toBe('kreuzheben')
    }
  })
  it('Schreibweise', () => {
    expect(parseSets('10-12@90 max12@90 8-10s@60 30t@60 frei@60').map(planText)).toEqual(['10–12', 'max. 12', '8–10 je Seite', '30 s', 'frei'])
    expect(['10-12@90 8-10@90 6-8@90', 'max12@90 max12@90', '10s@60 10s@60', '30t@60 30t@60', 'frei@60'].map((x) => setsText(parseSets(x)))).toEqual([
      '3 Sätze, 6–12 Wdh.', '2 Sätze, bis zu 12 Wdh.', '2 Sätze, 10 Wdh. je Seite', '2 Sätze, 30 Sekunden halten', '1 Satz, so viele du sauber schaffst',
    ])
  })
})

describe('Ablauf', () => {
  const start = { run: 1, day: 100 }
  const days = (s: ReturnType<typeof schedule>, n: number) => [...s.days.keys()].slice(0, n)
  it('ohne Pause genau wie im Plan', () => {
    expect(days(schedule(start, [], 100), 5)).toEqual([100, 101, 103, 104, 107])
    expect(days(schedule(start, [{ slot: 0, day: 100 }], 100), 3)).toEqual([101, 103, 104])
  })
  it('verpasstes Training rutscht nach hinten, nichts fällt weg', () => {
    const s = schedule(start, [{ slot: 0, day: 100 }], 104)
    expect(s.next?.index).toBe(1)
    expect(days(s, 3)).toEqual([104, 106, 107])
    expect(s.days.size).toBe(45)
  })
  it('Start in der Zukunft', () => expect(schedule(start, [], 97).nextDay).toBe(100))
  it('nie mehr als drei Tage am Stück', () => {
    const all = days(schedule(start, [], 100), 46)
    for (const d of all) expect([d + 1, d + 2, d + 3].every((x) => all.includes(x))).toBe(false)
  })
  it('geschafft', () => expect(schedule(start, SLOTS.map((s) => ({ slot: s.index, day: 100 + s.offset })), 170).next).toBeNull())
  it('jede geplante Einheit bringt Erz, eine zweite am selben Tag nicht', () => {
    const all = SLOTS.map((s) => s.offset)
    all.forEach((d, i) => expect(inBudget(all.slice(0, i), d)).toBe(true))
    expect(inBudget([5], 5)).toBe(false)
    expect(inBudget([1, 2, 3, 4, 5], 6)).toBe(false)
  })
  it('zählt volle Wochen', () => {
    const w = (slot: number, counted = true) => ({ program: { run: 1, slot }, counted }) as WorkoutRecord
    expect(fullWeeks([0, 1, 2].map((i) => w(i)))).toBe(0)
    expect(fullWeeks([0, 1, 2, 3, 3, 4].map((i) => w(i)))).toBe(1)
    expect(fullWeeks([w(0), w(1), w(2), w(3, false)])).toBe(0)
  })
})

describe('Vorschlag je Satz', () => {
  const [range, max, time, free] = parseSets('8-10@90 max12@90 30t@60 frei@60')
  const kit = { startKg: 40, stepKg: 2.5 }
  it('oben angekommen: mehr Gewicht, sonst eine Wiederholung mehr', () => {
    expect(adviseSet(range, { ...kit, last: { weightKg: 50, reps: 10 } })).toMatchObject({ weightKg: 52.5, reps: 8, kind: 'more-weight' })
    expect(adviseSet(range, { ...kit, last: { weightKg: 50, reps: 8 } })).toMatchObject({ weightKg: 50, reps: 9 })
    expect(adviseSet(range, { ...kit, last: { weightKg: 50, reps: 6 } })).toMatchObject({ weightKg: 47.5, reps: 8 })
    // Heute lief es schon besser: beim höheren Gewicht bleiben
    expect(adviseSet(range, { ...kit, last: { weightKg: 50, reps: 8 }, before: { weightKg: 52.5, reps: 9 } })).toMatchObject({ weightKg: 52.5, reps: 9 })
    expect(adviseSet(range, { ...kit, last: { weightKg: 50, reps: 8 }, before: { weightKg: 52.5, reps: 11 } })).toMatchObject({ weightKg: 52.5, reps: 8 })
    expect(adviseSet(range, { ...kit, last: { weightKg: 50, reps: 8 }, before: { weightKg: 52.5, reps: 7 } })).toMatchObject({ weightKg: 50, reps: 9 })
  })
  it('voriger Satz heute deutlich zu schwer: der nächste wird leichter', () => {
    expect(adviseSet(range, { ...kit, last: { weightKg: 50, reps: 8 }, before: { weightKg: 52.5, reps: 6 } })).toEqual({ weightKg: 47.5, reps: 8, kind: 'lighter-now' })
    // Gemessen an der Vorgabe des vorigen Satzes, nicht an der des nächsten
    const [a, b] = parseSets('12-15@90 6-8@90')
    const heavy = { ...kit, last: { weightKg: 60, reps: 7 }, beforePlan: a }
    expect(adviseSet(b, { ...heavy, before: { weightKg: 50, reps: 13 } })).toMatchObject({ weightKg: 60, reps: 8 })
    expect(adviseSet(b, { ...heavy, before: { weightKg: 50, reps: 8 } })).toMatchObject({ weightKg: 52.5, reps: 6, kind: 'lighter-now' })
  })
  it('neu aufbauen: ein Zehntel leichter, aber nie auf null', () => {
    expect(adviseSet(range, { ...kit, last: { weightKg: 50, reps: 8 }, ease: true })).toEqual({ weightKg: 45, reps: 10, kind: 'less-weight' })
    expect(adviseSet(range, { ...kit, last: { weightKg: 50, reps: 10 }, ease: true }).weightKg).toBe(45)
    expect(adviseSet(range, { startKg: 6, stepKg: 1, last: { weightKg: 2, reps: 8 }, ease: true }).weightKg).toBe(1)
    expect(adviseSet(max, { startKg: 0, stepKg: 2.5, bodyKg: 70, last: { weightKg: 0, reps: 7 }, ease: true })).toMatchObject({ weightKg: 0, reps: 8 })
  })
  it('getauschte Übungen gelten für den Durchgang', () => {
    const list = [{ id: 'bankdruecken', sets: [] }, { id: 'dips', sets: [] }]
    expect(withSwaps(list, { bankdruecken: 'brustpresse' }).map((x) => x.id)).toEqual(['brustpresse', 'dips'])
    expect(withSwaps(list, { bankdruecken: 'dips' }).map((x) => x.id)).toEqual(['bankdruecken', 'dips'])
    expect(withSwaps(list)).toEqual(list)
  })
  it('anderer Bereich als letztes Mal: Gewicht umgerechnet', () => {
    const a = adviseSet(range, { ...kit, last: { weightKg: 50, reps: 18 } })
    expect(a.weightKg).toBeGreaterThan(50)
    expect(a.weightKg).toBeLessThanOrEqual(60)
  })
  it('ohne Erfahrung: Startgewicht, danach aus dem vorigen Satz', () => {
    expect(adviseSet(range, kit).weightKg).toBe(40)
    expect(adviseSet(parseSets('6-8@90')[0], { ...kit, before: { weightKg: 40, reps: 12 } }).weightKg).toBeGreaterThan(40)
    expect(adviseSet(range, { ...kit, before: { weightKg: 40, reps: 5 } }).weightKg).toBeLessThanOrEqual(40)
  })
  it('Körpergewicht, Haltezeit und freie Anzahl', () => {
    expect(adviseSet(max, { startKg: 0, stepKg: 2.5, bodyKg: 70, last: { weightKg: 0, reps: 7 } })).toMatchObject({ weightKg: 0, reps: 8 })
    expect(adviseSet(max, { startKg: 0, stepKg: 2.5, bodyKg: 70, last: { weightKg: 0, reps: 12 } })).toMatchObject({ weightKg: 2.5, reps: 8 })
    expect(adviseSet(time, { startKg: 0, stepKg: 0 }).reps).toBe(30)
    expect(adviseSet(free, { startKg: 0, stepKg: 0, last: { weightKg: 0, reps: 15 } }).reps).toBe(16)
  })
})
