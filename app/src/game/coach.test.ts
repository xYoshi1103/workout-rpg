import { describe, expect, it } from 'vitest'
import { PROGRAMS } from '../config/program'
import type { SetRecord } from '../db/types'
import { findStall, isLight, similar } from './coach'
import { blockOf, slotsOf } from './program'

const DAY = 86400000
/** Je Eintrag ein Training: Sätze als [kg, Wdh.], Abstand in Tagen */
const log = (days: Array<Array<[number, number]>>, id = 'bankdruecken', gap = 4): SetRecord[] =>
  days.flatMap((sets, d) => sets.map(([weightKg, reps], k) => ({ workoutId: d + 1, exerciseId: id, loggedAt: d * gap * DAY + k * 1000, warmup: false, weightKg, reps })))

describe('Stillstand erkennen', () => {
  const flat: Array<[number, number]> = [[50, 8], [50, 8]]
  it('erst nach drei Trainings ohne besseren Satz', () => {
    expect(findStall('bankdruecken', log([flat, flat, flat]))).toBeNull()
    expect(findStall('bankdruecken', log([flat, flat, flat, flat]))).toMatchObject({ sessions: 3, ideas: ['less', 'swap', 'rest'], set: { weightKg: 50, reps: 8 } })
  })
  it('mehr Wiederholungen oder mehr Gewicht ist Fortschritt, egal in welchem Satz', () => {
    expect(findStall('bankdruecken', log([flat, flat, flat, [[50, 8], [50, 9]]]))).toBeNull()
    expect(findStall('bankdruecken', log([[[50, 10]], [[50, 10]], [[50, 10]], [[52.5, 8]]]))).toBeNull()
    expect(findStall('bankdruecken', log([[[60, 10]], [[60, 10]], [[60, 10]], [[62.5, 7]]]))).toBeNull()
  })
  it('auf und ab ist kein Fortschritt, ein leichter Satz mit vielen Wiederholungen auch nicht', () => {
    expect(findStall('bankdruecken', log([[[50, 8]], [[50, 7]], [[50, 8]], [[50, 7]]]))?.sessions).toBe(3)
    expect(findStall('bankdruecken', log([flat, flat, flat, [[50, 8], [35, 12]]]))?.sessions).toBe(3)
  })
  it('leichte Wochen, lange Pausen, andere Bereiche und frühere Entscheidungen zählen nicht', () => {
    const four = log([flat, flat, flat, flat])
    expect(findStall('bankdruecken', four, { light: new Set([3]) })).toBeNull()
    expect(findStall('bankdruecken', four, { since: 2 * DAY })).toBeNull()
    expect(findStall('bankdruecken', four, { now: 60 * DAY })).toBeNull()
    expect(findStall('bankdruecken', log([flat, flat, flat, flat], 'bankdruecken', 25))).toBeNull()
    expect(findStall('bankdruecken', log([[[50, 8]], [[50, 8]], [[35, 15]], [[35, 15]]]))).toBeNull()
  })
  it('der beste Vorschlag steht vorn', () => {
    const fading: Array<[number, number]> = [[50, 10], [50, 8], [50, 6]]
    expect(findStall('bankdruecken', log([fading, fading, fading, fading]))).toMatchObject({ fades: true, ideas: ['rest', 'less', 'swap'] })
    const ten = Array.from({ length: 10 }, () => flat)
    expect(findStall('bankdruecken', log(ten))?.ideas[0]).toBe('less')
    expect(findStall('beinbeuger', log(ten, 'beinbeuger'))?.ideas[0]).toBe('swap')
  })
  it('Körpergewicht: weniger Gewicht geht nicht. Halten und Cardio bleiben außen vor', () => {
    const own: Array<[number, number]> = [[0, 7]]
    expect(findStall('klimmzuege', log([own, own, own, own], 'klimmzuege'))?.ideas).toEqual(['rest', 'swap'])
    expect(findStall('crunches', log([own, own, own, own], 'crunches'))?.ideas).toEqual(['rest', 'swap'])
    expect(findStall('plank', log([own, own, own, own], 'plank'))).toBeNull()
  })
})

it('ähnliche Übungen: dieselbe Bewegung zuerst, nichts doppelt', () => {
  const list = similar('bankdruecken', ['kurzhantel-bank']).map((x) => x.id)
  expect(list[0]).toBe('brustpresse')
  expect(list).not.toContain('kurzhantel-bank')
  expect(list).not.toContain('bankdruecken')
  expect(similar('kniebeuge', []).map((x) => x.id)).toContain('hackenschmidt')
})

it('erkennt leichte Wochen eines Plans', () => {
  const p = PROGRAMS.find((x) => x.blocks.some((b) => b.light))!
  const light = slotsOf(p).find((s) => blockOf(p, s.week).light)!
  expect(isLight({ program: { run: 1, slot: light.index, id: p.id } })).toBe(true)
  expect(isLight({ program: { run: 1, slot: 0, id: p.id } })).toBe(false)
  expect(isLight({})).toBe(false)
})
