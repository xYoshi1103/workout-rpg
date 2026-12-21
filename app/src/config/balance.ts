/**
 * BALANCE-KONFIGURATION
 * ---------------------
 * Alle Zahlen, an denen du später drehen willst, stehen hier (und nur hier).
 * Nach jeder Änderung `npm test` laufen lassen: simulate.test.ts prüft, ob
 * Level 25 / 50 / 100 noch in den Zielzeiträumen liegen.
 * `npm run xp-tabelle` druckt die Rechnung für alle Trainingsrhythmen.
 */

/** Wochen-Basis, auf die alle Werte kalibriert sind (Trainingstage/Woche). */
export const BASE_DAYS_PER_WEEK = 4

/** Höchstes Level vor Prestige. */
export const MAX_LEVEL = 100

/**
 * XP-KURVE, gedacht in "Trainingswochen pro Level":
 *   bis kneeLevel:  startWeeks + earlyGrowth * Level   (wird spürbar länger)
 *   danach:         flacher Anstieg mit lateGrowth     (bleibt machbar)
 * XP für ein Level = Wochen * weeklyXp.
 * weeklyXp = erwartete XP einer planmäßigen Woche (Sätze, Abschluss, PRs, Quests).
 */
export const XP_CURVE = {
  weeklyXp: 3600,
  startWeeks: 0.12,
  earlyGrowth: 0.036,
  kneeLevel: 38,
  lateGrowth: 0.003,
}

/** XP-Quellen beim Training (Werte für 4 Tage/Woche, werden je Rhythmus skaliert). */
export const XP = {
  /** Arbeitssatz mit deinem üblichen Volumen */
  perSet: 30,
  /** Volumen im Vergleich zum eigenen 4-Wochen-Schnitt verändert Satz-XP in diesen Grenzen */
  minVolumeRatio: 0.7,
  maxVolumeRatio: 1.3,
  /** Workout abgeschlossen (Konsistenz zählt, nicht nur Kraft) */
  workoutComplete: 150,
  /** Rekord: gleich viel für Gewicht, Wiederholungen und 1RM, damit niemand Maximalversuche jagt */
  personalRecord: 75,
  /** Höchstens so viele Rekorde pro Workout geben XP (und pro Übung nur einer) */
  maxPrPerWorkout: 3,
  /** Ein Lauf zählt so viel wie diese Anzahl Sätze ... */
  runSetEquivalent: 15,
  /** ... ab dieser Dauer, kürzere Läufe anteilig */
  runFullMinutes: 20,
}

/** Schutz vor Übertraining: Mehr ist ab hier kaum noch mehr wert. */
export const LIMITS = {
  /** Ab so vielen Arbeitssätzen pro Workout zählen weitere nur noch anteilig */
  fullXpSetsPerWorkout: 24,
  /** Anteil für Sätze über dem Limit und für Workouts über dem Wochenplan */
  overLimitFactor: 0.25,
  /** Ab hier gilt ein Workout als echtes Training (Streak, Abschluss-XP) */
  minSetsForWorkout: 3,
  minRunMinutesForWorkout: 10,
}

export const STREAK = {
  /** +1 % XP pro voller Streak-Woche, höchstens +10 % */
  bonusPerWeek: 0.01,
  maxBonus: 0.1,
  startFreezes: 1,
  maxFreezes: 3,
  /** Nach so vielen vollständigen Wochen gibt es einen neuen Freeze */
  perfectWeeksPerFreeze: 2,
}

/** Wiederkehrer-Bonus nach längerer Pause. */
export const COMEBACK = {
  minGapDays: 10,
  xpMultiplier: 1.5,
  workouts: 3,
}

export const PR = {
  /** 1RM-Schätzungen aus mehr Wiederholungen sind zu ungenau */
  maxRepsFor1RM: 12,
  /** Wiederholungsrekorde zählen erst ab diesem Anteil des Höchstgewichts */
  minWeightShareForReps: 0.6,
  /** Pace-Rekorde erst ab dieser Distanz */
  minKmForPace: 3,
  /** Verbesserung in %, ab der ein Rekord "Episch" bzw. "Legendär" heißt (nur Optik) */
  epicPct: 2.5,
  legendaryPct: 7.5,
}

/** Satzvorschlag (doppelte Progression): Zielbereich der Wiederholungen je Ziel. */
export const REP_RANGES = {
  muscle: { compound: [6, 10], isolation: [10, 15], core: [10, 20] },
  endurance: { compound: [12, 15], isolation: [15, 20], core: [15, 25] },
  maintain: { compound: [8, 10], isolation: [10, 12], core: [10, 20] },
} as const

/** Ab diesem Anteil eines Levels erscheint "Fast geschafft". */
export const ALMOST_THERE = 0.85

/** Rangstufen: ab diesem Level gilt der Titel (alle 10 Level ein neuer). */
export const RANKS: ReadonlyArray<{ fromLevel: number; title: string }> = [
  { fromLevel: 1, title: 'Eisenlehrling' },
  { fromLevel: 10, title: 'Stahlkrieger' },
  { fromLevel: 20, title: 'Eisenherz' },
  { fromLevel: 30, title: 'Hantelschmied' },
  { fromLevel: 40, title: 'Eisenbrecher' },
  { fromLevel: 50, title: 'Bollwerk' },
  { fromLevel: 60, title: 'Champion' },
  { fromLevel: 70, title: 'Gigant' },
  { fromLevel: 80, title: 'Legende' },
  { fromLevel: 90, title: 'Titan' },
]

/** Nach so vielen Tagen ohne Backup erinnert die App (sobald es Daten gibt). */
export const BACKUP_REMINDER_DAYS = 14

/** Startwerte für Quests/Boss (die ersten 2 Wochen, bevor adaptiv gerechnet wird). */
export const QUEST_START = {
  /** Tages-Quest Gym: Gesamtvolumen pro Einheit in kg */
  dailyVolumeKg: 8000,
  /** Tages-Quest Laufen: Distanz in km */
  dailyRunKm: 5,
  /** Quest-Belohnungen in XP (bei 4 Tagen/Woche). Vergabe folgt in Phase 4. */
  dailyRewardXp: 120,
  weeklyRewardXp: 300,
  bossRewardXp: 1200,
}

export const BOSS_START = {
  name: 'Der Eisenkoloss',
  /** Monats-Volumen in kg bei BASE_DAYS_PER_WEEK Trainingstagen */
  monthlyVolumeKg: 145000,
}

/** Annahmen der Simulation (beeinflussen das Spiel nicht, nur die Rechnung). */
export const SIMULATION = {
  setsPerWorkout: 15,
  questSuccess: 0.85,
  /** Rekorde pro Woche: am Anfang viele, später wenige */
  prsPerWeek: [
    { untilWeek: 13, count: 3 },
    { untilWeek: 52, count: 1.5 },
    { untilWeek: Infinity, count: 0.75 },
  ],
}

const clampDays = (d: number) => Math.max(1, Math.min(7, d))

/** Skaliert Wochen-/Monatsziele mit den eingestellten Trainingstagen. */
export function weeklyScale(daysPerWeek: number): number {
  return clampDays(daysPerWeek) / BASE_DAYS_PER_WEEK
}

/** Skaliert Belohnungen pro Einheit gegenläufig: Jede Planwoche ist gleich viel wert. */
export function perSessionScale(daysPerWeek: number): number {
  return BASE_DAYS_PER_WEEK / clampDays(daysPerWeek)
}
