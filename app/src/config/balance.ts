/**
 * BALANCE-KONFIGURATION
 * ---------------------
 * Alle Zahlen, an denen du später drehen willst, stehen hier (und nur hier).
 * Nach jeder Änderung `npm test` laufen lassen. Die Zahlen der Mine stehen in config/mine.ts.
 */

/** Wochen-Basis, auf die alle Werte kalibriert sind (Trainingstage/Woche). */
export const BASE_DAYS_PER_WEEK = 4

/**
 * CARDIO: Es gibt keine Obergrenze, aber lange Einheiten zählen pro Minute immer weniger.
 * Gerechnet wird über das ganze Workout, Aufteilen in mehrere Einträge bringt also nichts.
 */
export const CARDIO = {
  /** Bis hier zählt jede Minute voll */
  fullUntil: 45,
  /** Bis hier halb */
  halfUntil: 90,
  halfRate: 0.5,
  /** Danach ein Viertel, ohne Ende */
  restRate: 0.25,
  /** Über dem Wochenplan bringt Cardio noch so viel Erz und Blockschläge (Kraft: nichts) */
  overPlan: 0.25,
}

/** Cardio an Geräten ohne Strecke: so viele Minuten sind so viel wert wie ein gelaufener Kilometer */
export const CARDIO_MIN_PER_KM = 6

/** Schutz vor Übertraining: Mehr ist ab hier kaum noch mehr wert. */
export const LIMITS = {
  /** Ab so vielen Arbeitssätzen pro Workout zählen weitere nur noch anteilig */
  fullSetsPerWorkout: 24,
  /** Anteil für Sätze über dem Limit und für Workouts über dem Wochenplan */
  overLimitFactor: 0.25,
  /** Ab hier gilt ein Workout als echtes Training */
  minSetsForWorkout: 3,
  minRunMinutesForWorkout: 10,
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

/** Nach so vielen Tagen ohne Backup erinnert die App (sobald es Daten gibt). */
export const BACKUP_REMINDER_DAYS = 28

/** Aufwärmsätze: Anteil des Arbeitsgewichts und Wiederholungen. Erst ab einem Mindestgewicht. */
export const WARMUP = {
  minWorkKg: 30,
  /** Ab diesem Arbeitsgewicht drei Stufen, darunter zwei */
  heavyFromKg: 60,
  heavy: [{ share: 0.5, reps: 8 }, { share: 0.7, reps: 5 }, { share: 0.85, reps: 3 }],
  light: [{ share: 0.5, reps: 8 }, { share: 0.75, reps: 4 }],
} as const
