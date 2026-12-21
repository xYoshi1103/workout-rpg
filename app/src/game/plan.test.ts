import { describe, expect, it } from 'vitest'
import { plannedSessionFor, sessionRotation, weekdayIndex } from './plan'

const ppl3 = { focus: 'gym', split: 'ppl', customSessions: [], trainingDays: [0, 2, 4] } as const

describe('Trainingsplan', () => {
  it('Montag = 0', () => {
    expect(weekdayIndex(new Date(2024, 0, 1))).toBe(0)
    expect(weekdayIndex(new Date(2024, 0, 7))).toBe(6)
  })

  it('dreht Push/Pull/Beine ueber die Trainingstage', () => {
    expect(plannedSessionFor(new Date(2024, 0, 1), ppl3).session).toBe('Push')
    expect(plannedSessionFor(new Date(2024, 0, 3), ppl3).session).toBe('Pull')
    expect(plannedSessionFor(new Date(2024, 0, 5), ppl3).session).toBe('Beine')
    expect(plannedSessionFor(new Date(2024, 0, 8), ppl3).session).toBe('Push')
  })

  it('erkennt Ruhetage', () => {
    expect(plannedSessionFor(new Date(2024, 0, 2), ppl3)).toEqual({ isTrainingDay: false, session: null })
  })

  it('verschiebt bei 4 Tagen die Rotation ueber Wochengrenzen', () => {
    const four = { ...ppl3, trainingDays: [0, 1, 3, 4] }
    const w1 = [1, 2, 4, 5].map((d) => plannedSessionFor(new Date(2024, 0, d), four).session)
    const w2 = [8, 9, 11, 12].map((d) => plannedSessionFor(new Date(2024, 0, d), four).session)
    expect(w1).toEqual(['Push', 'Pull', 'Beine', 'Push'])
    expect(w2).toEqual(['Pull', 'Beine', 'Push', 'Pull'])
  })

  it('haengt bei Fokus "beides" einen Lauf an', () => {
    expect(sessionRotation({ ...ppl3, focus: 'both', trainingDays: [0] })).toEqual(['Push', 'Pull', 'Beine', 'Lauf'])
    expect(sessionRotation({ ...ppl3, focus: 'run' })).toEqual(['Lauf'])
  })

  it('faellt bei leerem eigenen Split auf "Training" zurueck', () => {
    expect(sessionRotation({ ...ppl3, split: 'custom' })).toEqual(['Training'])
  })
})
