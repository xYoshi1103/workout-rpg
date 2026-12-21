/**
 * BALANCE-KONFIGURATION
 * ---------------------
 * Alle Zahlen, an denen du spaeter drehen willst, stehen hier (und nur hier):
 * XP-Kurve, Rangstufen, Quest-Startwerte, Boss-HP.
 *
 * ACHTUNG: Die XP-Kurve ist in Phase 1 nur ein VORLAEUFIGER Wert, damit das
 * Dashboard rechnen kann. Die Feinabstimmung auf die Ziele
 * (Level 25 ~ 3-4 Monate, Level 50 ~ 1 Jahr, Level 100 ~ 2-3 Jahre)
 * inklusive Rechnung passiert in Phase 3.
 */

/** Wochen-Basis, auf die alle Startwerte kalibriert sind (Trainingstage/Woche). */
export const BASE_DAYS_PER_WEEK = 4

/** Hoechstes Level vor Prestige. */
export const MAX_LEVEL = 100

/** XP, die von Level `l` auf `l+1` noetig sind: base + linear*l + quad*l^2 */
export const XP_CURVE = {
  base: 150,
  linear: 25,
  quad: 0.35,
}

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

/** Startwerte fuer Quests/Boss (die ersten 2 Wochen, bevor adaptiv gerechnet wird). */
export const QUEST_START = {
  /** Tages-Quest Gym: Gesamtvolumen pro Einheit in kg */
  dailyVolumeKg: 8000,
  /** Tages-Quest Laufen: Distanz in km */
  dailyRunKm: 5,
  /** Quest-Belohnung in XP */
  dailyRewardXp: 120,
}

export const BOSS_START = {
  name: 'Der Eisenkoloss',
  /** Monats-Volumen in kg bei BASE_DAYS_PER_WEEK Trainingstagen */
  monthlyVolumeKg: 145000,
}

/**
 * Skaliert Wochen-/Monatsziele mit den eingestellten Trainingstagen,
 * damit weniger Training NICHT bestraft und mehr NICHT ueberbelohnt wird.
 */
export function weeklyScale(daysPerWeek: number): number {
  return Math.max(1, Math.min(7, daysPerWeek)) / BASE_DAYS_PER_WEEK
}
