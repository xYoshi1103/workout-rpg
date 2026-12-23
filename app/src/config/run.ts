import type { CardType } from './draft'

/**
 * RUNS: ein Trainingsblock von 5 Wochen. 3 Aufbauwochen, 1 leichte Woche, 1 Boss-Woche.
 * Der Boss ist deine eigene Bestleistung vom Start. Ein Run endet immer positiv, es gibt keine Strafe.
 * Nichts hier gibt XP, und Belohnungen gibt es nur für Plan-Einheiten.
 */
export const RUN = {
  weekDays: 7,
  /** Woche für Woche: Art und angepeilte Wiederholungen im Tank */
  weeks: [
    { phase: 'build', name: 'Aufbau', rir: 3, text: 'Ruhig starten: etwa 3 Wiederholungen im Tank lassen.' },
    { phase: 'build', name: 'Aufbau', rir: 2, text: 'Steigern: etwa 2 Wiederholungen im Tank lassen.' },
    { phase: 'build', name: 'Aufbau', rir: 1, text: 'Härteste Woche: etwa 1 Wiederholung im Tank lassen.' },
    { phase: 'light', name: 'Erholung', rir: 4, text: 'Leichte Woche: etwa 60 % Gewicht, damit du zum Boss frisch bist.' },
    { phase: 'boss', name: 'Boss', rir: 1, text: 'Ein schwerer, sauberer Satz gegen deine alte Bestleistung.' },
  ],
  /** Startwert des Bosses: bestes geschätztes 1RM der letzten so vielen Tage (sonst aller Zeiten) */
  bestWindowDays: 84,
  /** Der Boss-Satz wird für so viele Wiederholungen berechnet (kein riskanter Einzelversuch) */
  bossReps: 5,
  /** Ab diesem Anteil der alten Bestleistung gilt der Boss als herausgefordert */
  standShare: 0.85,
  /** Unter diesem Anteil hat der Boss noch volle Lebenspunkte */
  hpFromShare: 0.8,
  /** So viele gezählte Einheiten braucht ein Run für Abschluss-Truhe und neue Karten */
  minWorkouts: 5,
  /** Startdeck: zwei Karten je Typ */
  starter: ['tempo', 'halt', 'explosiv', 'spannung', 'atem', 'pausenprofi'],
  rewardOptions: 3,
  /** Höchstens so viele Verbesserungen je Belohnung, der Rest sind neue Karten */
  rewardUpgrades: 1,
  relicOptions: 3,
  /** In diesen Wochen wählst du ein Relikt */
  relicWeeks: [1, 3],
  /** Kombo: so viele erfüllte Karten eines Typs in einer Run-Woche (bei wenigen Trainingstagen weniger) */
  comboSize: 3,
  comboMin: 2,
} as const

export type RunPhase = (typeof RUN.weeks)[number]['phase']

export const COMBO_NAME: Record<CardType, string> = {
  technik: 'Feinschliff',
  kraft: 'Volle Spannung',
  fokus: 'Klarer Kopf',
}

export interface Relic {
  id: string
  name: string
  text: string
}

/** Werte der Relikte, die am Training etwas ändern */
export const RELIC_FX = { sanduhr: 1.2, taktgeber: 0.85, anlauf: { share: 0.3, reps: 10 } } as const

export const RELICS: readonly Relic[] = [
  { id: 'geduld', name: 'Geduld', text: 'Mehr Gewicht wird erst vorgeschlagen, wenn du das Wiederholungsziel zweimal in Folge erreicht hast.' },
  { id: 'anlauf', name: 'Langer Anlauf', text: 'Der Aufwärmplan bekommt eine zusätzliche, sehr leichte Stufe.' },
  { id: 'sanduhr', name: 'Sanduhr', text: 'Empfohlene Pausen bei Grundübungen sind 20 % länger. Gut für schwere Sätze.' },
  { id: 'taktgeber', name: 'Taktgeber', text: 'Empfohlene Pausen bei Isolationsübungen sind 15 % kürzer. Spart Zeit.' },
  { id: 'fernglas', name: 'Fernglas', text: 'Vor jedem Workout ziehst du 4 Karten statt 3.' },
  { id: 'zweiter-blick', name: 'Zweiter Blick', text: 'Einmal je Workout darfst du neue Karten ziehen.' },
  { id: 'muenze', name: 'Glücksmünze', text: 'Kombos geben eine Silbertruhe statt einer Holztruhe.' },
]
export const RELIC_BY_ID: Record<string, Relic> = Object.fromEntries(RELICS.map((r) => [r.id, r]))
