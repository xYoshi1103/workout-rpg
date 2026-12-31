export type Focus = 'gym' | 'run' | 'both'
export type Goal = 'muscle' | 'endurance' | 'maintain'
export type SplitId = 'ppl' | 'fullbody' | 'upperlower' | 'custom'
export type WeightUnit = 'kg' | 'lb'
export type DistanceUnit = 'km' | 'mi'
export type ExerciseType = 'compound' | 'isolation' | 'core' | 'run'
export type PrType = 'weight' | 'oneRm' | 'reps' | 'distance' | 'pace'

/** Figur auf der Startseite: männlich oder weiblich. Ändert nur die Bilder. */
export type Figure = 'm' | 'f'

export interface Settings {
  id: 'main'
  onboarded: boolean
  focus: Focus
  goal: Goal
  /** Wochentage, Montag = 0 */
  trainingDays: number[]
  split: SplitId
  customSessions: string[]
  weightUnit: WeightUnit
  distanceUnit: DistanceUnit
  restSeconds: { compound: number; isolation: number; core: number }
  reduceMotion: boolean
  /** Animationen zeigen, auch wenn das Gerät sie abgeschaltet hat */
  forceMotion?: boolean
  haptics: boolean
  sound: boolean
  /** Zeitpunkt des letzten JSON-Backups (ms) */
  lastBackupAt: number | null
  /** Gewählte Figur, fehlt = männlich */
  figure?: Figure
  /** Körpergewicht in kg für die Kraftstandards (optional) */
  bodyWeightKg?: number
  /** Eigenes Stangengewicht je Übung ('kg:bankdruecken'), fehlt = das übliche */
  barWeights?: Record<string, number>
  /** Laufender Plan mit festem Ablauf: Durchgang, Tag der ersten Einheit und welcher (fehlt = 10-Wochen-Programm) */
  program?: { run: number; day: number; id?: string; swaps?: Record<string, string> }
  /** Fotos ohne Hintergrund zeigen */
  bodyOnly?: boolean
}

/** Vorgabe für einen Satz. `kind` fehlt bei einem normalen Bereich. */
export interface SetPlan {
  lo: number
  hi: number
  /** Pause danach in Sekunden */
  rest: number
  /** max: so viele wie gehen bis `hi`, side: je Seite, time: Sekunden halten, free: Anzahl frei */
  kind?: 'max' | 'side' | 'time' | 'free'
}

/** Ansicht eines Körperfotos */
export type Pose = 'front' | 'side' | 'back' | 'legs'
/** Körperfoto. Liegt nur auf diesem Gerät. */
export interface PhotoRecord {
  id?: number
  pose: Pose
  takenAt: number
  /** Programmwoche bei der Aufnahme */
  week?: number
  /** Immer das ganze, unveränderte Foto */
  image: Blob
  /** Umriss des Körpers für „Nur Körper“. Fehlt = noch nicht gesucht, null = kein Körper gefunden. */
  mask?: Blob | null
}

/** Körperwerte eines Tages, jeder Wert freiwillig */
export interface BodyRecord {
  /** Tageszahl, höchstens ein Eintrag je Tag */
  day: number
  weightKg?: number
  waistCm?: number
}

/** Deine Entscheidung, als eine Übung nicht weiterging */
export interface CoachChoice {
  /** less: leichter neu aufbauen, rest: länger pausieren, swap: getauscht, keep: weiter wie bisher */
  kind: 'less' | 'rest' | 'swap' | 'keep'
  /** Ab hier wird neu verglichen */
  at: number
}

/** Spielstand. Wird von Einstellungen NIE angefasst. */
export interface Profile {
  id: 'main'
  xp: number
  createdAt: number
  /** Gewähltes Farbthema und Titel (siehe config/rewards.ts), fehlt = Standard */
  theme?: string
  /** Gewählte Farbwelt (config/worlds.ts), fehlt = Neon */
  world?: string
  title?: string
  emblem?: string
  /** Konfetti-Stil der Rekord-Animation */
  effect?: string
  /** Wie oft neu gestartet (fehlt = 0) */
  prestige?: number
  /** Karten-Prestige je Übung: Punktestand bei jedem Neustart, je Eintrag ein Stern */
  cardPrestige?: Record<string, number[]>
  /** Zuletzt angesehene Rückblicke (Starttag des Zeitraums) */
  seenWeek?: number
  seenMonth?: number
  /** Deload-Hinweis ist bis zu diesem Tag (Tageszahl) ausgeblendet */
  deloadSnoozeDay?: number
  /** Sicherungs-Hinweis auf der Startseite ist bis zu diesem Tag ausgeblendet */
  backupSnoozeDay?: number
  /** Schon angesehene Rückblicke auf Pläne ('<Durchgang>:half' oder ':full') */
  recapSeen?: string[]
  /** Letzte Entscheidung je Übung, wenn es nicht weiterging */
  coach?: Record<string, CoachChoice>
  /** Leichte Wochen (Tageszahlen, inklusive). Ihre Einheiten zählen nicht für Vorschläge. */
  deloads?: Array<{ from: number; to: number; run?: number }>
  /** Höchstes je erreichtes Level (bleibt nach Prestige) */
  maxLevel?: number
}

/** Ab `day` galten diese Trainingstage. So wirken Planänderungen nie rückwirkend. */
export interface PlanEntry {
  day: number
  trainingDays: number[]
}

export interface WorkoutRecord {
  id?: number
  startedAt: number
  /** gesetzt = abgeschlossen; fehlt = läuft noch */
  endedAt?: number
  session: string
  /** Reihenfolge der Übungen (IDs aus der Bibliothek) */
  exerciseIds: string[]
  /** Geplante Arbeitssätze je Übung, beim Start festgelegt. Ein Ziel, kein Muss. */
  setGoals?: Record<string, number>
  /** Vorgabe je Satz und Übung (nur bei Plänen mit festem Ablauf) */
  plan?: Record<string, SetPlan[]>
  /** Einheit eines Plans mit festem Ablauf: Durchgang, Nummer und welcher Plan */
  program?: { run: number; slot: number; id?: string }
  /** Geplante Minuten je Cardio-Übung */
  cardioMin?: Record<string, number>
  /** Anteil am Wochenplan und XP-Faktoren, beim Start festgelegt (seit DB v3) */
  share?: number
  xpFactor?: number
  streakMult?: number
  comebackMult?: number
  prestigeMult?: number
  /** Zählt für Streak und Wochenplan (genug Sätze bzw. Laufzeit) */
  counted?: boolean
  /** Zählte als geplantes Workout (Plan-Einheit, kein Mehrtraining). Grundlage der Glücksleiste. */
  planned?: boolean
  /** Frühere Draft-Karten (gibt es nicht mehr). Erfüllte zählen weiter für die Glücksleiste. */
  draft?: DraftState
}

export interface DraftState {
  offer: string[]
  picked?: string
  /** Bewusst ohne Karte gestartet */
  skipped?: boolean
  /** Von dir bestätigt: Karte erfüllt */
  played?: boolean
  /** Punkte für die Glücksleiste, beim Wählen festgelegt (fehlt = 1) */
  points?: number
  /** Relikt Zweiter Blick: schon neu gezogen */
  redrawn?: boolean
}

export interface DeckCard {
  id: string
  /** Verbessert: füllt die Glücksleiste stärker */
  plus?: boolean
}

export interface RunResult {
  workouts: number
  cards: number
  combos: number
  bossScore: number
  outcome: 'none' | 'stood' | 'won'
  /** Neu freigeschaltete Karten */
  unlocked: string[]
}

/** Früherer Run (gibt es nicht mehr, bleibt als Verlauf in der Sicherung). */
export interface RunRecord {
  id?: number
  startDay: number
  /** Übung des Bosses und deine Bestleistung (geschätztes 1RM) beim Start */
  bossExerciseId: string
  startBest: number
  deck: DeckCard[]
  relics: string[]
  /** Ein Eintrag je Relikt-Woche */
  relicOffers: Array<{ offer: string[]; picked?: string }>
  /** Belohnungen nach Plan-Workouts. done = gewählte Möglichkeit, '' = verzichtet */
  rewards: Array<{ workoutId: number; offer: string[]; done?: string }>
  endedDay?: number
  abandoned?: boolean
  result?: RunResult
}

/** Ein Satz (Gym) oder ein Lauf (Distanz + Zeit). Gewicht immer in kg gespeichert. */
export interface SetRecord {
  id?: number
  workoutId: number
  exerciseId: string
  loggedAt: number
  warmup: boolean
  weightKg: number
  reps: number
  distanceKm?: number
  durationSec?: number
  /** Wiederholungen im Tank (0 = bis ans Versagen, 4 = vier oder mehr). Optional. */
  rir?: number
  prs?: PrType[]
  /** Mit diesem Satz wurde das Ziel vom letzten Mal geschafft (höchstens einer je Übung und Workout) */
  goal?: true
}

export type XpSource = 'set' | 'pr' | 'streak' | 'comeback' | 'workout' | 'quest'
  /** Dauerhafter Bonus durch Prestige */
  | 'prestigeBonus'
  /** Neustart: zieht die XP von Level 100 ab (einziger negativer Eintrag) */
  | 'prestige'

export type QuestKind = 'daily' | 'weekly' | 'monthly' | 'boss' | 'season'

/** Abgeschlossene Quests. Die ID enthält den Zeitraum, so kann jede nur einmal verbucht werden. */
export interface QuestLogEntry {
  id: string
  kind: QuestKind
  title: string
  unit: 'volume' | 'km' | 'workouts' | 'count'
  target: number
  completedAt: number
  xp: number
  workoutId?: number
}

export interface AchievementEntry {
  id: string
  unlockedAt: number
  workoutId?: number
}

/**
 * Sammelstücke: Saison-Belohnungen, Funde, Geschenke. `id` ist der Anlass (jeder nur einmal),
 * `item` das Stück (z. B. 'theme:frost', 'freeze').
 */
export interface UnlockEntry {
  id: string
  item: string
  at: number
  workoutId?: number
}

/** Persönliches Ziel: ein Gewicht, das du bei einer Übung einmal bewegen willst. */
export interface GoalRecord {
  id?: number
  exerciseId: string
  startKg: number
  targetKg: number
  createdAt: number
  /** Zeitpunkt, an dem das Ziel erreicht wurde */
  reachedAt?: number
}

/**
 * Früherer Dreh am Glücksrad. Das Rad gibt es nicht mehr, die Einträge bleiben als Verlauf:
 * Offene werden zu Kisten, Einträge mit Quelle 'workout' zählen weiter für die Glücksleiste.
 */
export interface SpinRecord {
  id: string
  source: 'workout' | 'mini' | 'goal' | 'region' | 'pr' | 'milestone'
  earnedAt: number
  workoutId?: number
  spunAt?: number
  /** Sammelstück, 'freeze' oder 'talent' */
  prize?: string
  /** Erster Wurf, der noch nicht entschieden ist (behalten oder nochmal drehen) */
  rolled?: { prize: string; kind: 'c' | 't' | 'f'; segment: number }
  /** Es wurde neu gedreht, der zweite Wurf gilt */
  rerolled?: boolean
  /** Verworfener erster Gewinn */
  skipped?: string
}

/** Rekord-Kiste. Ohne openedAt wartet sie noch. */
export interface ChestRecord {
  id: string
  tier: 'wood' | 'silver' | 'gold'
  earnedAt: number
  workoutId: number
  exerciseId: string
  /** Anteil, um den die Bestleistung stieg */
  improvement: number
  /** Woher die Kiste kommt (fehlt = Rekord) */
  origin?: 'luck' | 'milestone' | 'goal' | 'mini' | 'spin' | 'run' | 'combo' | 'mine' | 'warden'
  /** Glückskiste: so viele Punkte der Glücksleiste hat sie gekostet */
  cost?: number
  openedAt?: number
  /** Funde: 'shine:<Übung>', Sammelstück oder 'freeze' */
  loot?: string[]
}

/** Stand der Mine. Geld als normale Zahl (reicht bis 10^300). */
export interface MineRecord {
  id: 'main'
  money: number
  /** Insgesamt verdient, sinkt nie durch Käufe */
  earned: number
  /** Stufe je Ausbau. Fehlt in älteren Daten, dann gelten pick und cart. */
  ups?: Record<string, number>
  /** Alt: Stufen vor dem großen Ausbau */
  pick?: number
  cart?: number
  depth: number
  /** Ruhetage sind bis zu diesem Tag (Tageszahl) abgerechnet */
  shiftDay: number
  /** Riesenblock: Schläge im aktuellen Block */
  blockHits?: number
  /** Riesenblock: so viele sind schon zerbrochen */
  blocks?: number
  /** Kumpel: Stufe je Bergmann, `since` = bis hierhin ist ihr Gold gutgeschrieben */
  kumpel?: { levels: number[]; since: number }
  /** Unverkauftes Erz der Kumpel, angefangene Stücke zählen mit */
  crewOres?: Record<string, number>
  /** Stand vor dem ersten Testgeld (geheimes Testmenü). Fehlt, solange nicht getestet wird. */
  test?: TestSnapshot
}

export interface TestSnapshot {
  money: number
  earned: number
  ups: Record<string, number>
  depth: number
  shiftDay: number
  /** Damals schon verkaufte Ausbeuten mit Erlös */
  sold: Record<string, number>
  /** Damaliger Zustand der Schätze */
  treasures: Record<string, TreasureRecord['state']>
  /** Test-Erz im Lager */
  ores?: Record<string, number>
  kumpel?: MineRecord['kumpel']
  crewOres?: MineRecord['crewOres']
  /** Gesetzt, sobald das Level zum Testen angehoben wurde */
  level?: {
    /** So viele XP wurden geschenkt und gehen wieder ab */
    added: number
    achievements: string[]
    profile: Pick<Profile, 'prestige' | 'maxLevel' | 'theme' | 'world' | 'title' | 'emblem' | 'effect'>
  }
}

/** Ausbeute eines Workouts. `soldFor` fehlt, solange das Erz im Lager liegt. */
export interface HaulRecord {
  workoutId: number
  at: number
  ores: Record<string, number>
  soldFor?: number
  /** Nur Cardio über dem Wochenplan */
  extra?: boolean
  /** Zugabe aus zerbrochenen Riesenblöcken, in `ores` schon enthalten */
  block?: Record<string, number>
}

/** Schatz aus einer Kiste (id = Kiste). `value` ist der Wert beim Fund, darunter fällt er nie. */
export interface TreasureRecord {
  id: string
  item: string
  foundAt: number
  value: number
  state: 'new' | 'kept' | 'sold'
}

/** Eigene Übungsliste einer Einheit (ersetzt die Vorlage aus config/exercises.ts). */
export interface TemplateRecord {
  session: string
  exerciseIds: string[]
  /** Von dir festgelegte Sätze je Übung. Fehlt eine, rechnet die App sie aus. */
  sets?: Record<string, number>
  /** Geplante Minuten je Cardio-Übung */
  minutes?: Record<string, number>
  /** Zusätzlicher eigener Plan (nicht Teil des Splits) */
  own?: boolean
}

/** XP-Protokoll: Jede Gutschrift ist nachvollziehbar und kann zurückgenommen werden. */
export interface XpEntry {
  id?: number
  at: number
  amount: number
  source: XpSource
  workoutId?: number
  setId?: number
}
