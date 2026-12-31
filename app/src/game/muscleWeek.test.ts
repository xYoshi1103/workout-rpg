import { describe, expect, it } from 'vitest'
import { softBreaks } from '../lib/format'
import { muscleWeek, roomLeft } from './muscleWeek'

const did = (exerciseId: string, n: number, warmup = false) => Array.from({ length: n }, () => ({ exerciseId, warmup }))
const of = (list: ReturnType<typeof muscleWeek>, id: string) => list.find((m) => m.id === id)!

describe('Muskelkarte', () => {
  it('zählt Mithelfen halb und nennt die Übungen, die wichtigste zuerst', () => {
    const w = muscleWeek([...did('bankdruecken', 4), ...did('trizeps-seil', 2)], [], 'muscle')
    expect(of(w, 'brust')).toMatchObject({ sets: 4, goal: 12 })
    expect(of(w, 'trizeps').sets).toBe(4)
    expect(of(w, 'trizeps').from).toEqual([{ id: 'trizeps-seil', sets: 2, helps: false }, { id: 'bankdruecken', sets: 2, helps: true }])
    expect(of(w, 'waden')).toMatchObject({ sets: 0, heat: 0, from: [] })
  })
  it('Aufwärmen, Läufe und Beweglichkeit zählen nicht', () => {
    const w = muscleWeek([...did('bankdruecken', 3, true), ...did('lauf', 1)], [], 'muscle')
    expect(w.every((m) => m.sets === 0 && !m.from.length)).toBe(true)
  })
  it('wird mit jedem Satz heller, aber nie heller als voll', () => {
    const heat = (n: number) => of(muscleWeek(did('bankdruecken', n), [], 'muscle'), 'brust').heat
    expect(heat(6)).toBeGreaterThan(heat(3))
    expect(heat(12)).toBe(1)
    expect(heat(20)).toBe(1)
  })
  it('der Richtwert passt zum Ziel', () => {
    expect(of(muscleWeek([], [], 'maintain'), 'brust').goal).toBe(6)
  })
  it('was der Plan noch bringt, gilt nicht als Lücke', () => {
    const full = ['bankdruecken', 'rudern', 'seitheben', 'bizepscurls', 'trizeps-seil', 'beinstrecker', 'beinbeuger', 'hip-thrust', 'wadenheben', 'crunches'].map((id) => ({ id, sets: 12 }))
    expect(roomLeft(muscleWeek([], full, 'muscle'))).toEqual([])
    const noCalves = roomLeft(muscleWeek([], full.filter((x) => x.id !== 'wadenheben'), 'muscle'))
    expect(noCalves.map((m) => m.id)).toEqual(['waden'])
    expect(roomLeft(muscleWeek([], [], 'muscle'))).toHaveLength(2)
  })
  it('trennt lange Übungsnamen an der Wortfuge', () => {
    expect(softBreaks('Langhantel Schrägbankdrücken')).toBe('Langhantel Schrägbank\u00ADdrücken')
    expect(softBreaks('Rudern am Kabel')).toBe('Rudern am Kabel')
  })
})
