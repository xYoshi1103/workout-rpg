import { REGIONS, type Region } from '../config/journey'

export interface JourneyState {
  index: number
  region: Region
  next: Region | null
  /** 0 bis 1 auf dem Weg zur nächsten Region */
  share: number
}

/** Region zum Level. Ab dem ersten Prestige zählt die letzte Region. */
export function journeyAt(level: number, prestige = 0): JourneyState {
  const lv = prestige > 0 ? REGIONS[REGIONS.length - 1].level : level
  let index = 0
  REGIONS.forEach((r, i) => {
    if (lv >= r.level) index = i
  })
  const region = REGIONS[index]
  const next = REGIONS[index + 1] ?? null
  return { index, region, next, share: next ? (lv - region.level) / (next.level - region.level) : 1 }
}
