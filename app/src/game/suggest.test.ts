import { describe, expect, it } from 'vitest'
import type { SetRecord } from '../db/types'
import { detectStall, sessionScores, suggestNext } from './suggest'

const sets = (...x: [number, number, number?][]) => x.map(([weightKg, reps, rir]) => ({ weightKg, reps, rir }))

describe('suggestNext', () => {
  // muscle/compound: 6 bis 10 Wiederholungen
  it('oben im Bereich: mehr Gewicht, unten neu anfangen', () => {
    expect(suggestNext(sets([60, 10, 2]), 'compound', 'muscle', 2.5)).toEqual({ weightKg: 62.5, reps: 6, kind: 'more-weight' })
  })
  it('ohne Anstrengung: eine Wiederholung mehr', () => {
    expect(suggestNext(sets([60, 8]), 'compound', 'muscle', 2.5)).toEqual({ weightKg: 60, reps: 9, kind: 'more-reps' })
  })
  it('sehr leicht: zwei Wiederholungen mehr, aber nie über das Ende des Bereichs', () => {
    expect(suggestNext(sets([60, 7, 3]), 'compound', 'muscle', 2.5)).toMatchObject({ reps: 9, kind: 'more-reps' })
    expect(suggestNext(sets([60, 9, 4]), 'compound', 'muscle', 2.5)).toMatchObject({ reps: 10 })
  })
  it('bis ans Versagen: Niveau halten statt mehr zu verlangen', () => {
    expect(suggestNext(sets([60, 8, 0]), 'compound', 'muscle', 2.5)).toEqual({ weightKg: 60, reps: 8, kind: 'hold' })
  })
  it('Versagen unter dem Zielbereich: eine Stufe leichter', () => {
    expect(suggestNext(sets([60, 4, 0]), 'compound', 'muscle', 2.5)).toEqual({ weightKg: 57.5, reps: 6, kind: 'less-weight' })
  })
  it('Versagen oben im Bereich zählt als geschafft: mehr Gewicht', () => {
    expect(suggestNext(sets([60, 10, 0]), 'compound', 'muscle', 2.5)).toMatchObject({ kind: 'more-weight' })
  })
  it('der härteste Satz entscheidet', () => {
    expect(suggestNext(sets([60, 8, 3], [60, 8, 0]), 'compound', 'muscle', 2.5)).toMatchObject({ kind: 'hold' })
  })
  it('Körpergewicht ohne Stufe: Wiederholungen steigern, Zeit in 5er-Schritten', () => {
    expect(suggestNext(sets([0, 12, 2]), 'core', 'muscle', 0)).toEqual({ weightKg: 0, reps: 13, kind: 'more-reps' })
    expect(suggestNext(sets([0, 30, 2]), 'core', 'muscle', 0, true)).toMatchObject({ reps: 35 })
    expect(suggestNext(sets([0, 12, 0]), 'core', 'muscle', 0)).toMatchObject({ kind: 'hold' })
  })
  it('Läufe und leere Historie geben nichts', () => {
    expect(suggestNext([], 'compound', 'muscle', 2.5)).toBeNull()
    expect(suggestNext(sets([0, 1]), 'run', 'muscle', 0)).toBeNull()
  })
})

const row = (workoutId: number, weightKg: number, reps: number, warmup = false): SetRecord =>
  ({ workoutId, exerciseId: 'x', loggedAt: workoutId, warmup, weightKg, reps })

describe('Stillstand', () => {
  it('bester Wert je Einheit, Aufwärmen zählt nicht', () => {
    const s = sessionScores([row(1, 100, 1, true), row(1, 60, 8), row(1, 60, 10), row(2, 60, 8)])
    expect(s).toHaveLength(2)
    expect(s[0].score).toBeGreaterThan(s[1].score)
  })
  it('kein Stillstand, solange es besser wird', () => {
    expect(detectStall([row(1, 60, 8), row(2, 60, 9), row(3, 62.5, 8), row(4, 62.5, 9), row(5, 65, 8)])).toBeNull()
  })
  it('drei Einheiten ohne Bestleistung', () => {
    const h = [row(1, 60, 8), row(2, 62.5, 8), row(3, 62.5, 8), row(4, 60, 8), row(5, 60, 8)]
    expect(detectStall(h)).toEqual({ sessions: 3 })
  })
  it('zu wenige Einheiten geben keinen Alarm', () => {
    expect(detectStall([row(1, 60, 8), row(2, 60, 8), row(3, 60, 8)])).toBeNull()
  })
  it('das laufende Workout zählt nicht mit', () => {
    const h = [row(1, 60, 8), row(2, 60, 8), row(3, 60, 8), row(4, 60, 8), row(5, 80, 8)]
    expect(detectStall(h, 5)).toEqual({ sessions: 3 })
    expect(detectStall(h)).toBeNull()
  })
  it('Körpergewicht: Wiederholungen entscheiden', () => {
    const h = [row(1, 0, 10), row(2, 0, 10), row(3, 0, 10), row(4, 0, 10)]
    expect(detectStall(h)).toEqual({ sessions: 3 })
  })
})
