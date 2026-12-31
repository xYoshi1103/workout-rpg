/**
 * DAS 10-WOCHEN-PROGRAMM
 * ----------------------
 * Je Übung die Sätze als "Wiederholungen@Pause in Sekunden", mit Leerzeichen getrennt:
 *   10-12@90      Bereich          max12@90   so viele wie gehen, höchstens 12
 *   10s@60        je Seite 10      30t@60     30 Sekunden halten
 *   frei@60       Anzahl frei
 * Woche 1 bis 4 sind Push und Pull im Wechsel, ab Woche 5 kommt der Beintag dazu.
 */
export type ProgramSession = 'Push' | 'Pull' | 'Beine'
export type ProgramList = ReadonlyArray<readonly [id: string, sets: string]>
export interface ProgramBlock {
  /** Erste und letzte Woche */
  weeks: readonly [number, number]
  sessions: Partial<Record<ProgramSession, ProgramList>>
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

export const PROGRAM: readonly ProgramBlock[] = [
  {
    weeks: [1, 2],
    sessions: {
      Push: [['schraegbank', FOUR], ['kurzhantel-bank', THREE], ['kurzhantel-schulter', THREE], ['seitheben', SIDE], ['enges-bankdruecken', THREE], ['kniebeuge', SQUAT], ['donkey-wadenheben', CALVES]],
      Pull: [['klimmzuege', MAX12], ['t-hantel-rudern', THREE], ['kurzhantel-rudern', THREE], ['kreuzheben', DEADLIFT], ['langhantel-curls', THREE], ['hammercurls', '8-10@90 6-8@60'], ['toes-to-bar', FREE], ['russian-twist', TWIST]],
    },
  },
  {
    weeks: [3, 4],
    sessions: {
      Push: [['bankdruecken', FOUR], ['kurzhantel-schraegbank', THREE], ['schulterdruecken', THREE], ['seitheben-sitzend', SIDE], ['dips', MAX12], ['kniebeuge', SQUAT], ['wadenheben', CALVES]],
      Pull: [['klimmzuege-untergriff', MAX12], ['rudern', THREE], ['kabelrudern', THREE], ['kreuzheben', DEADLIFT], ['sz-curls', THREE], ['curls-eingedreht', '10-12@90 8-10@60'], ['situps', FREE], ['beine-anheben', FREE]],
    },
  },
  {
    weeks: [5, 7],
    sessions: {
      Push: [['schraegbank', FOUR], ['kurzhantel-bank', FOUR], ['kurzhantel-schulter', THREE], ['seitheben', SIDE], ['enges-bankdruecken', THREE], ['trizeps-seil', '12-15@60 10-12@60'], ['situps', FREE], ['plank', PLANK]],
      Pull: [['klimmzuege', '6-12@90 6-12@90 6-12@90'], ['t-hantel-rudern', THREE], ['kurzhantel-rudern', THREE], ['seitheben-vorgebeugt', '10-12@60 10-12@60 10-12@90'], ['langhantel-curls', THREE], ['hammercurls', '8-10@90 6-8@60'], ['toes-to-bar', FREE], ['russian-twist', TWIST]],
      Beine: LEGS,
    },
  },
  {
    weeks: [8, 10],
    sessions: {
      Push: [['bankdruecken', FOUR], ['kurzhantel-schraegbank', FOUR], ['schulterdruecken', THREE], ['seitheben-sitzend', SIDE], ['dips', MAX12], ['french-press', '10-12@90 8-10@90 6-8@60'], ['situps', FREE], ['beine-anheben', FREE]],
      Pull: [['klimmzuege-untergriff', MAX12], ['rudern', THREE], ['kabelrudern', THREE], ['seitheben-schraegbank', '10-12@60 10-12@60 10-12@90'], ['sz-curls', '10-12@60 8-10@60 6-8@90'], ['curls-eingedreht', '10-12@90 6-8@90'], ['knie-anheben', 'max20@60 max20@60 max20@60'], ['plank', PLANK]],
      Beine: LEGS,
    },
  },
]

export const PROGRAM_WEEKS = 10
/** Ab dieser Woche fünf Tage mit Beintag */
export const LEGS_FROM_WEEK = 5
/** Trainingstage einer Woche (1 = Training) */
export const WEEK_PATTERN = { four: [1, 1, 0, 1, 1, 0, 0], five: [1, 1, 1, 0, 1, 1, 0] } as const
/** Aufwärmen vor jeder Einheit */
export const PROGRAM_WARMUP = '5 Minuten Laufband oder Seilspringen'
/** Erzwungene Grenze: mehr Einheiten in sieben Tagen sieht das Programm nie vor */
export const MAX_PER_WEEK = 5
/** Unter so vielen Sekunden Bewegung je Satz rechnet die Zeitschätzung nicht */
export const SECONDS_PER_SET = 40
