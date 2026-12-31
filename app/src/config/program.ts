/**
 * PLÄNE MIT FESTEM ABLAUF
 * -----------------------
 * Je Übung die Sätze als "Wiederholungen@Pause in Sekunden", mit Leerzeichen getrennt:
 *   10-12@90      Bereich          max12@90   so viele wie gehen, höchstens 12
 *   10s@60        je Seite 10      30t@60     30 Sekunden halten
 *   frei@60       Anzahl frei
 */
export type ProgramList = ReadonlyArray<readonly [id: string, sets: string]>
export interface ProgramBlock {
  /** Erste und letzte Woche */
  weeks: readonly [number, number]
  sessions: Readonly<Record<string, ProgramList>>
  /** Trainingstage einer Woche (1 = Training) */
  days: readonly number[]
  /** Die Einheiten laufen über Wochen weiter, statt jeden Montag vorn zu beginnen */
  rolling?: boolean
  /** Weniger Sätze zur Erholung */
  light?: boolean
}
export type ProgramId = '10w' | '10w-plus' | 'ganzkoerper' | 'ober-unter'
export interface Program {
  id: ProgramId
  name: string
  weeks: number
  /** Für wen, ein Satz */
  hint: string
  about: string
  /** Nicht mehr in der Auswahl. Bleibt für laufende Durchgänge und frühere Trainings. */
  retired?: boolean
  blocks: readonly ProgramBlock[]
}

const FOUR = '10-12@90 8-10@90 6-8@90 6-8@90'
const THREE = '10-12@90 8-10@90 6-8@90'
const SIDE = '10-12@60 8-10@90'
const CALVES = '15-20@60 15-20@60 15-20@60'
const MAX12 = 'max12@90 max12@90 max12@90'
const FREE = 'frei@60 frei@60 frei@60'
const DEADLIFT = '6-8@120 4-6@120 4-6@90'
const TWIST = '10s@60 10s@60 10s@60'
const PLANK = '30t@60 30t@60 30t@60'

const LEGS: ProgramList = [
  ['kniebeuge', '12-15@120 10-12@120 8-10@120 6-8@120'],
  ['kreuzheben', '6-8@120 4-6@120 4-6@120 4-6@120'],
  ['beinpresse', '10-12@90 8-10@90'],
  ['ausfallschritte', '8-10s@90 6-8s@90'],
  ['beinbeuger', '10-12@90 8-10@90'],
  ['wadenheben', CALVES],
  ['donkey-wadenheben', CALVES],
]
const SQUAT = '12-15@120 10-12@120 8-10@120 6-8@90'

const FOUR_DAYS = [1, 1, 0, 1, 1, 0, 0], FIVE_DAYS = [1, 1, 1, 0, 1, 1, 0], THREE_DAYS = [1, 0, 1, 0, 1, 0, 0]

/** Woche 1 bis 4 sind Push und Pull im Wechsel, ab Woche 5 kommt der Beintag dazu. */
const TEN_WEEKS: readonly ProgramBlock[] = [
  {
    weeks: [1, 2], days: FOUR_DAYS,
    sessions: {
      Push: [['schraegbank', FOUR], ['kurzhantel-bank', THREE], ['kurzhantel-schulter', THREE], ['seitheben', SIDE], ['enges-bankdruecken', THREE], ['kniebeuge', SQUAT], ['donkey-wadenheben', CALVES]],
      Pull: [['klimmzuege', MAX12], ['t-hantel-rudern', THREE], ['kurzhantel-rudern', THREE], ['kreuzheben', DEADLIFT], ['langhantel-curls', THREE], ['hammercurls', '8-10@90 6-8@60'], ['toes-to-bar', FREE], ['russian-twist', TWIST]],
    },
  },
  {
    weeks: [3, 4], days: FOUR_DAYS,
    sessions: {
      Push: [['bankdruecken', FOUR], ['kurzhantel-schraegbank', THREE], ['schulterdruecken', THREE], ['seitheben-sitzend', SIDE], ['dips', MAX12], ['kniebeuge', SQUAT], ['wadenheben', CALVES]],
      Pull: [['klimmzuege-untergriff', MAX12], ['rudern', THREE], ['kabelrudern', THREE], ['kreuzheben', DEADLIFT], ['sz-curls', THREE], ['curls-eingedreht', '10-12@90 8-10@60'], ['situps', FREE], ['beine-anheben', FREE]],
    },
  },
  {
    weeks: [5, 7], days: FIVE_DAYS, rolling: true,
    sessions: {
      Push: [['schraegbank', FOUR], ['kurzhantel-bank', FOUR], ['kurzhantel-schulter', THREE], ['seitheben', SIDE], ['enges-bankdruecken', THREE], ['trizeps-seil', '12-15@60 10-12@60'], ['situps', FREE], ['plank', PLANK]],
      Pull: [['klimmzuege', '6-12@90 6-12@90 6-12@90'], ['t-hantel-rudern', THREE], ['kurzhantel-rudern', THREE], ['seitheben-vorgebeugt', '10-12@60 10-12@60 10-12@90'], ['langhantel-curls', THREE], ['hammercurls', '8-10@90 6-8@60'], ['toes-to-bar', FREE], ['russian-twist', TWIST]],
      Beine: LEGS,
    },
  },
  {
    weeks: [8, 10], days: FIVE_DAYS, rolling: true,
    sessions: {
      Push: [['bankdruecken', FOUR], ['kurzhantel-schraegbank', FOUR], ['schulterdruecken', THREE], ['seitheben-sitzend', SIDE], ['dips', MAX12], ['french-press', '10-12@90 8-10@90 6-8@60'], ['situps', FREE], ['beine-anheben', FREE]],
      Pull: [['klimmzuege-untergriff', MAX12], ['rudern', THREE], ['kabelrudern', THREE], ['seitheben-schraegbank', '10-12@60 10-12@60 10-12@90'], ['sz-curls', '10-12@60 8-10@60 6-8@90'], ['curls-eingedreht', '10-12@90 6-8@90'], ['knie-anheben', 'max20@60 max20@60 max20@60'], ['plank', PLANK]],
      Beine: LEGS,
    },
  },
]

/* ---------- Ganzkörper, drei Tage ---------- */

const MAIN = '8-10@150 8-10@150 6-8@150'
const MID = '10-12@90 8-10@90 8-10@90'
const TWO = '10-12@75 10-12@75'
const HIGH = '12-15@60 12-15@60'

/** Leichte Woche: höchstens zwei Sätze je Übung */
const lighter = (sessions: ProgramBlock['sessions']): ProgramBlock['sessions'] =>
  Object.fromEntries(Object.entries(sessions).map(([k, list]) => [k, list.map(([id, sets]) => [id, sets.split(' ').slice(0, 2).join(' ')] as const)]))

const FULL_1: ProgramBlock['sessions'] = {
  'Ganzkörper A': [['kniebeuge', MAIN], ['bankdruecken', MAIN], ['kabelrudern', MID], ['beinbeuger', TWO], ['seitheben', HIGH], ['sz-curls', TWO], ['wadenheben', HIGH], ['plank', '30t@60 30t@60']],
  'Ganzkörper B': [['rdl', MAIN], ['kurzhantel-schraegbank', MID], ['latziehen', MID], ['beinpresse', MID], ['kurzhantel-schulter', TWO], ['trizeps-seil', TWO], ['wadenheben-sitzend', HIGH], ['beine-anheben', 'frei@60 frei@60']],
}
const FULL_2: ProgramBlock['sessions'] = {
  'Ganzkörper A': [['kniebeuge', MAIN], ['bankdruecken', MAIN], ['rudern', MID], ['beinbeuger', TWO], ['seitheben-sitzend', HIGH], ['hammercurls', TWO], ['wadenheben', HIGH], ['plank', '30t@60 30t@60']],
  'Ganzkörper B': [['rdl', MAIN], ['kurzhantel-bank', MID], ['latziehen', MID], ['beinpresse', MID], ['schulterdruecken', TWO], ['trizeps-ueberkopf', TWO], ['wadenheben-sitzend', HIGH], ['knie-anheben', 'max20@60 max20@60']],
}

/* ---------- 10-Wochen-Programm, neue Fassung ---------- */

const PULL_FIRST = '6-8@180 4-6@180 4-6@180'
const SQUAT_FIRST = '10-12@150 8-10@150 8-10@150 6-8@150'
const TWO_MID = '8-10@90 8-10@90'
const REAR = '12-15@60 12-15@60'
/** Beine von Anfang an: Kniebeugen und Kreuzheben stehen vorn, solange du frisch bist */
const PLUS_1: ProgramBlock['sessions'] = {
  Push: [['kniebeuge', SQUAT_FIRST], ['schraegbank', MAIN], ['kurzhantel-bank', TWO_MID], ['kurzhantel-schulter', TWO_MID], ['seitheben', HIGH], ['trizeps-seil', TWO], ['donkey-wadenheben', CALVES]],
  Pull: [['kreuzheben', PULL_FIRST], ['klimmzuege', MAX12], ['kurzhantel-rudern', TWO_MID], ['beinbeuger', TWO], ['seitheben-vorgebeugt', REAR], ['langhantel-curls', MID], ['toes-to-bar', FREE]],
}
const PLUS_2: ProgramBlock['sessions'] = {
  Push: [['kniebeuge', SQUAT_FIRST], ['bankdruecken', MAIN], ['kurzhantel-schraegbank', TWO_MID], ['schulterdruecken', TWO_MID], ['seitheben-sitzend', HIGH], ['french-press', TWO], ['wadenheben', CALVES]],
  Pull: [['kreuzheben', PULL_FIRST], ['klimmzuege-untergriff', MAX12], ['kabelrudern', TWO_MID], ['beinbeuger', TWO], ['seitheben-schraegbank', REAR], ['sz-curls', MID], ['russian-twist', TWIST]],
}
const PLUS_LEGS: ProgramList = [['kreuzheben', PULL_FIRST], ['kniebeuge', MAIN], ['beinpresse', TWO_MID], ['ausfallschritte', '8-10s@90 8-10s@90'], ['beinbeuger', MID], ['wadenheben', CALVES], ['donkey-wadenheben', '15-20@60 15-20@60']]
const PLUS_3: ProgramBlock['sessions'] = {
  Push: [['schraegbank', MAIN], ['kurzhantel-bank', MID], ['kurzhantel-schulter', MID], ['seitheben', HIGH], ['enges-bankdruecken', TWO_MID], ['trizeps-seil', TWO], ['plank', PLANK]],
  Pull: [['klimmzuege', MAX12], ['t-hantel-rudern', MID], ['kurzhantel-rudern', TWO_MID], ['seitheben-vorgebeugt', REAR], ['langhantel-curls', MID], ['hammercurls', TWO], ['toes-to-bar', FREE]],
  Beine: PLUS_LEGS,
}
const PLUS_4: ProgramBlock['sessions'] = {
  Push: [['bankdruecken', MAIN], ['kurzhantel-schraegbank', MID], ['schulterdruecken', MID], ['seitheben-sitzend', HIGH], ['dips', 'max12@90 max12@90'], ['french-press', TWO], ['beine-anheben', FREE]],
  Pull: [['klimmzuege-untergriff', MAX12], ['rudern', MID], ['kabelrudern', TWO_MID], ['seitheben-schraegbank', REAR], ['sz-curls', MID], ['curls-eingedreht', TWO], ['knie-anheben', 'max20@60 max20@60 max20@60']],
  Beine: PLUS_LEGS,
}

/* ---------- Ober- und Unterkörper, vier Tage ---------- */

const CALF = '12-15@60 12-15@60 12-15@60'
const HALF_1: ProgramBlock['sessions'] = {
  'Oben A': [['bankdruecken', MAIN], ['kabelrudern', MID], ['kurzhantel-schulter', MID], ['latziehen', MID], ['seitheben', HIGH], ['sz-curls', TWO], ['trizeps-seil', TWO]],
  'Unten A': [['kniebeuge', MAIN], ['rdl', MAIN], ['beinstrecker', TWO], ['beinbeuger', TWO], ['wadenheben', CALF], ['plank', PLANK]],
  'Oben B': [['schraegbank', MAIN], ['rudern', MID], ['klimmzuege', MAX12], ['fliegende', MID], ['reverse-fly', HIGH], ['hammercurls', TWO], ['trizeps-ueberkopf', TWO]],
  'Unten B': [['beinpresse', MAIN], ['hip-thrust', MID], ['ausfallschritte', '8-10s@90 8-10s@90'], ['beinbeuger', MID], ['wadenheben-sitzend', CALF], ['beine-anheben', FREE]],
}
const HALF_2: ProgramBlock['sessions'] = {
  'Oben A': [['bankdruecken', MAIN], ['t-hantel-rudern', MID], ['schulterdruecken', MID], ['latziehen', MID], ['seitheben-sitzend', HIGH], ['langhantel-curls', TWO], ['trizepsdruecken', TWO]],
  'Unten A': [['kniebeuge', MAIN], ['rdl', MAIN], ['beinstrecker', TWO], ['beinbeuger', TWO], ['wadenheben', CALF], ['russian-twist', TWIST]],
  'Oben B': [['kurzhantel-schraegbank', MAIN], ['kurzhantel-rudern', MID], ['klimmzuege-untergriff', MAX12], ['butterfly', MID], ['seitheben-vorgebeugt', HIGH], ['curls-eingedreht', TWO], ['french-press', TWO]],
  'Unten B': [['beinpresse', MAIN], ['hip-thrust', MID], ['bulgarische-kniebeuge', '8-10s@90 8-10s@90'], ['beinbeuger', MID], ['wadenheben-sitzend', CALF], ['knie-anheben', 'max20@60 max20@60 max20@60']],
}

/** Der erste gilt für alles, was noch keine Kennung gespeichert hat. Kennungen und Reihenfolge der Einheiten nie ändern. */
export const PROGRAMS: readonly Program[] = [
  {
    id: '10w', name: '10-Wochen-Programm, alte Fassung', weeks: 10, retired: true,
    hint: 'Viel Umfang für den Oberkörper, eher für Geübte',
    about: 'Vier Wochen Push und Pull im Wechsel, ab Woche 5 kommt der Beintag dazu.',
    blocks: TEN_WEEKS,
  },
  {
    id: '10w-plus', name: '10-Wochen-Programm', weeks: 10,
    hint: 'Push, Pull und Beine, wenn du schon etwas Übung hast',
    about: 'Erst Push und Pull im Wechsel, beide mit Übungen für die Beine. Woche 5 ist zum Erholen leichter, ab Woche 6 kommt ein eigener Beintag dazu.',
    blocks: [
      { weeks: [1, 2], days: FOUR_DAYS, sessions: PLUS_1 },
      { weeks: [3, 4], days: FOUR_DAYS, sessions: PLUS_2 },
      { weeks: [5, 5], days: FOUR_DAYS, light: true, sessions: lighter(PLUS_2) },
      { weeks: [6, 8], days: FIVE_DAYS, rolling: true, sessions: PLUS_3 },
      { weeks: [9, 10], days: FIVE_DAYS, rolling: true, sessions: PLUS_4 },
    ],
  },
  {
    id: 'ganzkoerper', name: 'Ganzkörper', weeks: 8,
    hint: 'Gut zum Einsteigen oder mit wenig Zeit',
    about: 'Zwei Einheiten im Wechsel, jede trainiert den ganzen Körper. Woche 5 ist zum Erholen leichter.',
    blocks: [
      { weeks: [1, 4], days: THREE_DAYS, rolling: true, sessions: FULL_1 },
      { weeks: [5, 5], days: THREE_DAYS, rolling: true, light: true, sessions: lighter(FULL_1) },
      { weeks: [6, 8], days: THREE_DAYS, rolling: true, sessions: FULL_2 },
    ],
  },
  {
    id: 'ober-unter', name: 'Ober- und Unterkörper', weeks: 8,
    hint: 'Gleich viel für oben und unten',
    about: 'Zweimal oben, zweimal unten, jede Woche gleich. Woche 5 ist zum Erholen leichter.',
    blocks: [
      { weeks: [1, 4], days: FOUR_DAYS, sessions: HALF_1 },
      { weeks: [5, 5], days: FOUR_DAYS, light: true, sessions: lighter(HALF_1) },
      { weeks: [6, 8], days: FOUR_DAYS, sessions: HALF_2 },
    ],
  },
]

/** Pläne zur Auswahl */
export const CHOICES = PROGRAMS.filter((p) => !p.retired)

/** Aufwärmen vor jeder Einheit */
export const PROGRAM_WARMUP = '5 Minuten Laufband oder Seilspringen'
/** Erzwungene Grenze: mehr Einheiten in sieben Tagen sieht kein Plan vor */
export const MAX_PER_WEEK = 5
/** Unter so vielen Sekunden Bewegung je Satz rechnet die Zeitschätzung nicht */
export const SECONDS_PER_SET = 40
