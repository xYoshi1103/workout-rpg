import { describe, expect, it } from 'vitest'
import { barFor, loadBar } from './plates'

describe('Scheibenrechner', () => {
  it('zieht die Stange ab und verteilt auf zwei Seiten', () => {
    expect(loadBar(70, 20, 'kg')).toEqual({ plates: [25], rest: 0 })
    expect(loadBar(72.5, 20, 'kg')).toEqual({ plates: [25, 1.25], rest: 0 })
    expect(loadBar(140, 20, 'kg')).toEqual({ plates: [25, 25, 10], rest: 0 })
    expect(loadBar(135, 45, 'lb')).toEqual({ plates: [45], rest: 0 })
  })
  it('kennt nur die Stange, zu leicht und einen Rest', () => {
    expect(loadBar(20, 20, 'kg')).toEqual({ plates: [], rest: 0 })
    expect(loadBar(15, 20, 'kg')).toBeNull()
    expect(loadBar(21, 20, 'kg')).toEqual({ plates: [], rest: 1 })
  })
  it('gilt nur für Stangenübungen, das eigene Gewicht geht vor', () => {
    expect(barFor('bankdruecken', 'kg')).toBe(20)
    expect(barFor('french-press', 'kg')).toBe(10)
    expect(barFor('beinpresse', 'kg')).toBeNull()
    expect(barFor('bankdruecken', 'kg', { 'kg:bankdruecken': 15 })).toBe(15)
    expect(barFor('bankdruecken', 'lb', { 'kg:bankdruecken': 15 })).toBe(45)
  })
})
