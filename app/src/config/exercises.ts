import type { ExerciseType } from '../db/types'

export interface Exercise {
  id: string
  name: string
  type: ExerciseType
  group: 'Brust' | 'Rücken' | 'Schultern' | 'Arme' | 'Beine' | 'Core' | 'Ausdauer' | 'Mobility'
  /** Schrittweite der +/- Buttons in kg */
  stepKg: number
  /** Startgewicht, wenn es noch keine Historie gibt (kg) */
  startKg: number
  /** Bewegter Körperanteil bei Körpergewichtsübungen (kg, Richtwert für die XP-Berechnung) */
  bodyKg?: number
  /** Haltezeit in Sekunden statt Wiederholungen */
  timed?: boolean
  /** Cardio-Gerät ohne Strecke: es zählt nur die Zeit */
  minutesOnly?: boolean
  /** Von dir angelegt (nicht Teil der eingebauten Bibliothek) */
  custom?: boolean
}

const e = (id: string, name: string, type: ExerciseType, group: Exercise['group'], startKg: number, stepKg = 2.5, extra: Partial<Exercise> = {}): Exercise => ({
  id, name, type, group, startKg, stepKg, ...extra,
})

/** Eingebaute Uebungen. Die vollstaendige Bibliothek mit eigenen Uebungen folgt in Phase 5. */
export const EXERCISES: Exercise[] = [
  e('bankdruecken', 'Langhantel Bankdrücken', 'compound', 'Brust', 40),
  e('schraegbank', 'Langhantel Schrägbankdrücken', 'compound', 'Brust', 30),
  e('kurzhantel-bank', 'Kurzhantel Flachbankdrücken', 'compound', 'Brust', 20),
  e('fliegende', 'Fliegende', 'isolation', 'Brust', 10, 1),
  e('dips', 'Dips', 'compound', 'Brust', 0, 2.5, { bodyKg: 70 }),
  e('brustpresse', 'Brustpresse', 'compound', 'Brust', 35, 5),
  e('liegestuetze', 'Liegestütze', 'compound', 'Brust', 0, 2.5, { bodyKg: 50 }),
  e('butterfly', 'Butterfly', 'isolation', 'Brust', 30, 5),
  e('rudern', 'Langhantel Rudern', 'compound', 'Rücken', 40),
  e('latziehen', 'Latziehen', 'compound', 'Rücken', 40, 5),
  e('klimmzuege', 'Klimmzüge', 'compound', 'Rücken', 0, 2.5, { bodyKg: 70 }),
  e('kabelrudern', 'Kabelrudern sitzend', 'compound', 'Rücken', 35, 5),
  e('kurzhantel-rudern', 'Kurzhantel Rudern einarmig', 'compound', 'Rücken', 20, 2),
  e('ueberzuege', 'Überzüge am Kabel', 'isolation', 'Rücken', 20, 2.5),
  e('face-pulls', 'Face Pulls', 'isolation', 'Rücken', 15, 2.5),
  e('schulterdruecken', 'Langhantel Schulterdrücken', 'compound', 'Schultern', 30),
  e('kurzhantel-schulter', 'Kurzhantel Schulterdrücken', 'compound', 'Schultern', 14, 2),
  e('seitheben', 'Kurzhantel Seitheben', 'isolation', 'Schultern', 8, 1),
  e('reverse-fly', 'Reverse Fly', 'isolation', 'Schultern', 8, 1),
  e('bizepscurls', 'Bizepscurls', 'isolation', 'Arme', 12, 1),
  e('hammercurls', 'Kurzhantel Hammercurls', 'isolation', 'Arme', 12, 1),
  e('scott-curls', 'Scott-Curls', 'isolation', 'Arme', 15, 2.5),
  e('trizepsdruecken', 'Trizepsdrücken', 'isolation', 'Arme', 20, 2.5),
  e('french-press', 'SZ French Press', 'isolation', 'Arme', 20, 2.5),
  e('trizeps-ueberkopf', 'Trizepsdrücken über Kopf', 'isolation', 'Arme', 15, 2.5),
  e('enges-bankdruecken', 'Langhantel Bankdrücken, enger Griff', 'compound', 'Arme', 30),
  e('kniebeuge', 'Langhantel Kniebeuge', 'compound', 'Beine', 50),
  e('rdl', 'Rumänisches Kreuzheben', 'compound', 'Beine', 50),
  e('kreuzheben', 'Langhantel Kreuzheben', 'compound', 'Beine', 60),
  e('beinpresse', 'Beinpresse', 'compound', 'Beine', 80, 5),
  e('hackenschmidt', 'Hackenschmidt', 'compound', 'Beine', 40, 5),
  e('bulgarische-kniebeuge', 'Bulgarische Kniebeuge', 'compound', 'Beine', 16, 2),
  e('hip-thrust', 'Hip Thrust', 'compound', 'Beine', 50, 5),
  e('ausfallschritte', 'Ausfallschritte', 'compound', 'Beine', 20),
  e('beinbeuger', 'Beinbeuger', 'isolation', 'Beine', 30, 2.5),
  e('beinstrecker', 'Beinstrecker', 'isolation', 'Beine', 30, 2.5),
  e('wadenheben', 'Wadenheben stehend', 'isolation', 'Beine', 40, 5),
  e('wadenheben-sitzend', 'Wadenheben sitzend', 'isolation', 'Beine', 25, 5),
  e('plank', 'Planke', 'core', 'Core', 0, 0, { timed: true }),
  e('hanging-leg-raise', 'Beinheben hängend', 'core', 'Core', 0, 0),
  e('cable-crunch', 'Cable Crunch', 'core', 'Core', 20, 2.5),
  e('crunches', 'Crunches', 'core', 'Core', 0, 0),
  // Aus dem 10-Wochen-Programm
  e('kurzhantel-schraegbank', 'Kurzhantel Schrägbankdrücken', 'compound', 'Brust', 16, 2),
  e('t-hantel-rudern', 'T-Hantel Rudern', 'compound', 'Rücken', 25),
  e('klimmzuege-untergriff', 'Klimmzüge, umgekehrter Griff', 'compound', 'Rücken', 0, 2.5, { bodyKg: 70 }),
  e('seitheben-sitzend', 'Kurzhantel Seitheben sitzend', 'isolation', 'Schultern', 7, 1),
  e('seitheben-vorgebeugt', 'Kurzhantel Seitheben vorgebeugt', 'isolation', 'Schultern', 6, 1),
  e('seitheben-schraegbank', 'Kurzhantel Seitheben vorgebeugt auf der Schrägbank', 'isolation', 'Schultern', 6, 1),
  e('langhantel-curls', 'Langhantel Curls', 'isolation', 'Arme', 20),
  e('sz-curls', 'SZ-Curls', 'isolation', 'Arme', 20),
  e('curls-eingedreht', 'Kurzhantel Curls eingedreht', 'isolation', 'Arme', 10, 1),
  e('trizeps-seil', 'Trizepsdrücken am Seil', 'isolation', 'Arme', 15, 2.5),
  e('donkey-wadenheben', 'Donkey Wadenheben an der Beinpresse', 'isolation', 'Beine', 50, 5),
  e('toes-to-bar', 'Toes to Bar', 'core', 'Core', 0, 0),
  e('russian-twist', 'Russian Twist', 'core', 'Core', 5, 2.5),
  e('situps', 'Situps', 'core', 'Core', 0, 0),
  e('beine-anheben', 'Beine anheben', 'core', 'Core', 0, 0),
  e('knie-anheben', 'Knie anheben', 'core', 'Core', 0, 0),
  e('lauf', 'Lauf', 'run', 'Ausdauer', 0, 0),
  e('laufband', 'Laufband', 'run', 'Ausdauer', 0, 0),
  e('fahrrad', 'Fahrrad', 'run', 'Ausdauer', 0, 0, { minutesOnly: true }),
  e('crosstrainer', 'Crosstrainer', 'run', 'Ausdauer', 0, 0, { minutesOnly: true }),
  e('rudergeraet', 'Rudergerät', 'run', 'Ausdauer', 0, 0, { minutesOnly: true }),
  e('treppensteiger', 'Treppensteiger', 'run', 'Ausdauer', 0, 0, { minutesOnly: true }),
  e('seilspringen', 'Seilspringen', 'run', 'Ausdauer', 0, 0, { minutesOnly: true }),
  // Mobility: Haltezeit in Sekunden, füttert den Stat Beweglichkeit
  e('mob-huefte', 'Hüftöffner', 'core', 'Mobility', 0, 0, { timed: true }),
  e('mob-schulter', 'Schulter-Mobility', 'core', 'Mobility', 0, 0, { timed: true }),
  e('mob-wirbelsaeule', 'Katze-Kuh', 'core', 'Mobility', 0, 0, { timed: true }),
  e('mob-beinrueckseite', 'Beinrückseite dehnen', 'core', 'Mobility', 0, 0, { timed: true }),
]

export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((x) => [x.id, x]))

/** Eigene Übungen aus der Datenbank. Wird beim Start und bei jeder Änderung neu gesetzt (siehe App.tsx). */
let custom: Exercise[] = []
const customById = new Map<string, Exercise>()

export function setCustomExercises(list: readonly Exercise[]): void {
  custom = list.map((x) => ({ ...x, custom: true }))
  customById.clear()
  for (const x of custom) customById.set(x.id, x)
}

/** Eingebaute und eigene Übungen. */
export const allExercises = (): Exercise[] => [...EXERCISES, ...custom]

/** Unbekannte IDs (z. B. aus spaeteren App-Versionen) fuehren nie zum Absturz. */
export function getExercise(id: string): Exercise {
  return EXERCISE_BY_ID[id] ?? customById.get(id) ?? { id, name: id, type: 'compound', group: 'Brust', stepKg: 2.5, startKg: 20 }
}

export const EXERCISE_GROUPS: Exercise['group'][] = ['Brust', 'Rücken', 'Schultern', 'Arme', 'Beine', 'Core', 'Ausdauer', 'Mobility']

/** Vorlagen je Einheit. Eigene Split-Namen starten leer und werden per "Uebung hinzufuegen" gefuellt. */
export const SESSION_TEMPLATES: Record<string, string[]> = {
  Push: ['bankdruecken', 'schraegbank', 'schulterdruecken', 'seitheben', 'trizepsdruecken'],
  Pull: ['klimmzuege', 'rudern', 'latziehen', 'face-pulls', 'bizepscurls'],
  Beine: ['kniebeuge', 'rdl', 'beinpresse', 'beinbeuger', 'wadenheben'],
  Ganzkörper: ['kniebeuge', 'bankdruecken', 'rudern', 'schulterdruecken', 'plank'],
  Oberkörper: ['bankdruecken', 'rudern', 'schulterdruecken', 'latziehen', 'bizepscurls', 'trizepsdruecken'],
  Unterkörper: ['kniebeuge', 'rdl', 'beinpresse', 'beinbeuger', 'wadenheben'],
  Lauf: ['lauf'],
}
