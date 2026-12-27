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
  /** XP: Nach XP.runFullMinutes bringt jede weitere gewertete Minute so viele Sätze */
  xpSetsPerMinute: 0.2,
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

/** Progression: Anstrengung und Stillstand. Nichts davon gibt XP. */
export const PROGRESSION = {
  /** So viele Wiederholungen im Tank gelten als "sehr leicht" (Vorschlag +2 statt +1) */
  easyRir: 3,
  /** Höchster wählbarer Wert (entspricht "4 oder mehr") */
  maxRir: 4,
  /** So viele Einheiten ohne Bestleistung gelten als Stillstand */
  stallSessions: 3,
  /** Kleiner Spielraum: unter dieser Steigerung zählt es nicht als Fortschritt */
  stallTolerance: 0.005,
}

/** Anpassung nach jedem Satz */
export const AUTOREG = {
  /** Angepeilte Wiederholungen im Tank außerhalb eines Runs */
  targetRir: 1,
  /** Größter Sprung von Satz zu Satz (mindestens aber eine Gewichtsstufe) */
  maxShift: 0.1,
  /** So viele Wiederholungen mehr im Tank als geplant: gleich mehr Gewicht statt mehr Wiederholungen */
  tooEasy: 2,
}

/**
 * Wochen-Volumen je Muskelgruppe: harte Sätze pro Woche. Richtwerte aus der Trainingsforschung,
 * keine Vorschrift. Mehr ist nicht besser: über dem Bereich steigt vor allem die Müdigkeit.
 */
export const VOLUME = {
  groups: [
    { id: 'Brust', band: [10, 20] },
    { id: 'Rücken', band: [10, 20] },
    { id: 'Schultern', band: [8, 16] },
    { id: 'Arme', band: [6, 14] },
    { id: 'Beine', band: [10, 20] },
    { id: 'Core', band: [4, 12] },
  ] as const,
  /** Zählt als harter Satz bei höchstens so vielen Wiederholungen im Tank */
  maxHardRir: 3,
  /** Bereich je Trainingsziel */
  goalFactor: { muscle: 1, endurance: 0.7, maintain: 0.5 },
}

/** Ab diesem Anteil eines Levels erscheint "Fast geschafft". */
export const ALMOST_THERE = 0.85

/** Rangstufen: ab diesem Level gilt der Titel (alle 10 Level ein neuer). */
export const RANKS: ReadonlyArray<{ fromLevel: number; title: string; color: string; blurb: string }> = [
  { fromLevel: 1, title: 'Steinklopfer', color: '#9aa3c7', blurb: 'Jeder Schacht beginnt mit dem ersten Schlag.' },
  { fromLevel: 10, title: 'Redstone-Tüftler', color: '#ff6b6b', blurb: 'Die Gewohnheit sitzt. Jetzt läuft die Maschine.' },
  { fromLevel: 20, title: 'Diamantgräber', color: '#4de8ee', blurb: 'Du trainierst nicht mehr, weil du musst.' },
  { fromLevel: 30, title: 'Netherit-Schmied', color: '#ff8a3d', blurb: 'Du formst dich selbst.' },
  { fromLevel: 40, title: 'Leerenwandler', color: '#a78bfa', blurb: 'Plateaus sind für dich nur Wände, und Wände kann man abbauen.' },
  { fromLevel: 50, title: 'Drachenbezwinger', color: '#ff7bff', blurb: 'Ein Jahr Disziplin. Der Drache hatte keine Chance.' },
  { fromLevel: 60, title: 'Mondschürfer', color: '#8fb4ff', blurb: 'Andere sehen den Mond, du gräbst ihn aus.' },
  { fromLevel: 70, title: 'Schwarzlicht-Meister', color: '#ffd84d', blurb: 'Kraft, die man spürt, bevor man sie sieht.' },
  { fromLevel: 80, title: 'Sternengräber', color: '#4dffc3', blurb: 'Unter dir liegt kein Stein mehr, nur noch Sterne.' },
  { fromLevel: 90, title: 'Minenlegende', color: '#ffffff', blurb: 'Tiefer geht es kaum. Danach wartet Prestige.' },
]

/** Nach so vielen Tagen ohne Backup erinnert die App (sobald es Daten gibt). */
export const BACKUP_REMINDER_DAYS = 28

/** Startwerte für Quests/Boss (die ersten 2 Wochen, bevor adaptiv gerechnet wird). */
export const QUEST_START = {
  /** Tages-Quest Gym: Gesamtvolumen pro Einheit in kg */
  dailyVolumeKg: 8000,
  /** Tages-Quest Laufen: Distanz in km */
  dailyRunKm: 5,
  /**
   * Quest-Belohnungen in XP bei 4 Tagen/Woche. Die Tages-Quest wird pro Einheit
   * gegenläufig skaliert, damit jede Planwoche gleich viel wert ist. Pro Woche
   * (Tages-Quests + Wochen-Quests) und Monat (Monats-Quest + Boss) bleibt die
   * Summe gleich, so passt die Simulation (simulate.ts) weiterhin.
   */
  dailyRewardXp: 120,
  /** Pro Wochen-Quest (es gibt zwei) */
  weeklyRewardXp: 150,
  monthlyRewardXp: 400,
  bossRewardXp: 800,
}

/**
 * Ziele passen sich an: Durchschnitt der letzten 28 Tage mal Faktor.
 * Der Boss bekommt bewusst 1,0: Wer seinen Plan einhält, besiegt ihn.
 */
export const QUEST_ADAPTIVE = {
  lookbackDays: 28,
  /** Unter so vielen Workouts im Rückblick gelten die festen Startwerte */
  minWorkouts: 4,
  /** Pro Einheit der gleichen Art mindestens so viele, sonst Startwert */
  minSameSession: 2,
  dailyGrowth: 1.1,
  weeklyGrowth: 1.05,
  bossGrowth: 1.0,
  /** Ziel fällt nie unter diesen Anteil des Startwerts (Schutz vor Deload-Spirale) */
  floorShare: 0.5,
  /** Monats-Quest: Anteil der geplanten Einheiten, die genügen (Krankheit, Urlaub) */
  monthlyShare: 0.8,
}

/** Tages-Quest: Start-Faktor je Einheit (Beintag hat mehr Volumen als Brusttag). */
export const SESSION_FACTORS: Record<string, number> = {
  Push: 0.85,
  Pull: 0.8,
  Beine: 1.4,
  Ganzkörper: 1.1,
  Oberkörper: 1.0,
  Unterkörper: 1.3,
}

/** Ein gelaufener Kilometer zählt für Wochenziel und Boss so viel wie diese Last in kg. */
export const RUN_KG_PER_KM = 1600
/** Cardio an Geräten ohne Strecke: so viele Minuten sind so viel wert wie ein gelaufener Kilometer */
export const CARDIO_MIN_PER_KM = 6

/** Monats-Bosse. Saison-Bosse stehen in config/seasons.ts. */
export const BOSSES = [
  'Der Eisenkoloss', 'Der Schattenheber', 'Die Hantelhydra', 'Der Kettenbrecher',
  'Der Hallenwächter', 'Die Stahlspinne', 'Der Magnesiummagier', 'Der Plattenpanzer',
  'Der Langhantellord', 'Die Rostbestie', 'Der Pausenräuber', 'Der Jahresendgegner',
]

export const BOSS_START = {
  /** Monats-Last in kg bei BASE_DAYS_PER_WEEK Trainingstagen */
  monthlyVolumeKg: 145000,
}

/**
 * Stats: Punkte laufen unbegrenzt auf, die Anzeige ist 0 bis 99 mit abnehmendem Ertrag:
 * wert = 99 * (1 - e^(-punkte / scale)). Richtwert: etwa 40 bis 50 nach einem Jahr
 * passender Training (scale = Punkte für Wert 63).
 */
export const STATS = {
  kraft: { label: 'Kraft', short: 'Kraft', scale: 110000 },
  ausdauer: { label: 'Ausdauer', short: 'Ausd.', scale: 41000 },
  beweglichkeit: { label: 'Beweglichkeit', short: 'Beweg.', scale: 27500 },
  disziplin: { label: 'Disziplin', short: 'Disz.', scale: 30000 },
}
/**
 * Form der Stat-Kurve: Wert = 99 * (1 - e^-((Punkte/scale)^exp)).
 * Exponent unter 1 = steiler Start (erste Woche ca. 5, erster Monat ca. 13, erstes Jahr ca. 55 bei Kraft),
 * danach immer flacher.
 */
export const STAT_CURVE_EXP = 0.7
export type StatId = keyof typeof STATS

/**
 * Deload-Hinweis (nur ein Vorschlag, nie Pflicht, nie mit Nachteilen für Streak oder XP).
 * Wer eine leichte Woche einlegt, verliert keine Streak: Die geplanten Einheiten bleiben bestehen,
 * es wird nur das Gewicht verringert.
 */
export const DELOAD = {
  /** So viele volle Wochen am Stück ohne leichte Woche lösen den Hinweis aus */
  weeksBeforeHint: 6,
  /** Eine Woche gilt als leicht, wenn ihr Volumen unter diesem Anteil des Schnitts liegt */
  lightWeekShare: 0.7,
  /** Leistungsdelle: letzte Einheiten gegen die davor, bei mindestens so vielen Einheiten */
  recentSessions: 2,
  baselineSessions: 3,
  minSessions: 5,
  dropShare: 0.05,
  minDroppedLifts: 2,
  /** Empfohlenes Gewicht in der Deload-Woche (Anteil der gewohnten Last) */
  suggestedLoad: 0.6,
  /** Hinweis nach "Später" so viele Tage ausblenden */
  snoozeDays: 14,
  /** Zu viele Sätze bis ans Versagen: Anteil der bewerteten Sätze der letzten Tage */
  failureShare: 0.5,
  failureMinRated: 10,
  failureWindowDays: 14,
  /** So viele Grundübungen im Stillstand lösen den Hinweis aus */
  minStalledLifts: 2,
  /** Dauer der leichten Woche in Tagen */
  weekDays: 7,
} as const

/** Aufwärmsätze: Anteil des Arbeitsgewichts und Wiederholungen. Erst ab einem Mindestgewicht. */
export const WARMUP = {
  minWorkKg: 30,
  /** Ab diesem Arbeitsgewicht drei Stufen, darunter zwei */
  heavyFromKg: 60,
  heavy: [{ share: 0.5, reps: 8 }, { share: 0.7, reps: 5 }, { share: 0.85, reps: 3 }],
  light: [{ share: 0.5, reps: 8 }, { share: 0.75, reps: 4 }],
} as const

/** Empfohlene Pause: Basis aus den Einstellungen, angepasst an Last und Anstrengung. */
export const REST_RULES = {
  /** Schwerer Satz: höchstens so viele Wiederholungen */
  heavyMaxReps: 5,
  heavyFactor: 1.3,
  /** Bis ans Versagen (0 im Tank) bzw. knapp davor (1) */
  failureFactor: 1.25,
  nearFactor: 1.1,
  /** Viele Wiederholungen, leichte Last */
  lightMinReps: 12,
  lightFactor: 0.85,
  warmupMaxSec: 60,
  minSec: 30,
  maxSec: 300,
  roundSec: 5,
} as const

/** Disziplin-Punkte je Ereignis */
export const DISCIPLINE = { perWorkout: 40, perQuest: 30, perBestStreakDay: 4 }
/** Sätze mit so vielen Wiederholungen füttern zusätzlich Ausdauer (Anteil der Satz-XP) */
export const HIGH_REP = { fromReps: 15, share: 0.25 }

/**
 * SAISONS: alle `weeks` Wochen neue Quests, neuer Saison-Boss, neue Sammelstücke.
 * Der Saison-Boss verliert Leben durch Planerfüllung, nicht durch Extra-Training:
 * Eine erfüllte Planwoche gibt genau pointsPerWeek, egal ob sie aus 2 oder 6 Einheiten besteht.
 * 10 Wochen * 100 = 1000 Punkte, nötig sind 10 Stufen * 75 = 750. Rund drei Wochen
 * Krankheit oder Urlaub sind also eingeplant. Saisons geben bewusst KEINE XP.
 * Achtung: `weeks` nachträglich zu ändern verschiebt laufende Saisons.
 */
export const SEASON = {
  weeks: 10,
  stages: 10,
  pointsPerWeek: 100,
  pointsPerStage: 75,
  /** Zusatzpunkte je Saison-Quest (drei pro Saison) */
  questPoints: 40,
  /** Saison-Quests verlangen nur diesen Anteil dessen, was bei voller Planerfüllung zusammenkommt */
  questShare: 0.7,
  /** Bonus für einen Extra-Tag (nach komplett erfüllter Planwoche), höchstens einmal pro Kalendermonat */
  extraDayPoints: 25,
  /** So viele volle Planwochen verlangt die Quest "Volle Wochen" */
  fullWeeks: 6,
}

/** PRESTIGE: freiwilliger Neustart ab Level 100. Nur Level und XP beginnen neu, alles andere bleibt. */
export const PRESTIGE = {
  /** Dauerhafter Bonus auf Trainings-XP (Sätze, Rekorde, Abschluss) je Prestige-Stufe */
  xpBonusPerStage: 0.05,
  /** Ab so vielen Stufen wächst der Bonus nicht weiter */
  maxBonusStages: 5,
}

/**
 * ÜBERRASCHUNGS-FUNDE nach einem Workout. Rein kosmetisch oder ein Freeze, nie XP.
 * Gerechnet wird in Planwochen, damit jeder Rhythmus gleich viele Funde bekommt.
 * Extra-Einheiten über dem Plan haben keine Fundchance.
 */
export const DROPS = {
  /** Erwartete Funde pro erfüllter Planwoche */
  perWeek: 0.5,
  /** Garantierter erster Fund bzw. spätester nächster Fund nach so vielen Planwochen */
  firstWithinWeeks: 1,
  guaranteedWeeks: 3,
  /** Anteil der Funde, die ein Gratis-Freeze statt eines Sammelstücks sind */
  freezeShare: 0.25,
  /** Kein weiterer Freeze-Fund ab so vielen Freezes im Vorrat */
  maxFreezeStock: 5,
  /** Willkommensgeschenk nach einer Pause höchstens alle so viele Tage */
  comebackGiftDays: 30,
}

export const prestigeMultiplier = (prestige: number) =>
  1 + Math.min(PRESTIGE.maxBonusStages, Math.max(0, prestige)) * PRESTIGE.xpBonusPerStage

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
