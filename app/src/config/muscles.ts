import type { Exercise } from './exercises'

export type MuscleId = 'brust' | 'ruecken' | 'schultern' | 'bizeps' | 'trizeps' | 'quads' | 'hams' | 'po' | 'waden' | 'bauch'

/**
 * Zielsätze je Muskel und Woche beim Ziel Muskelaufbau. Hilfsmuskeln zählen halb
 * (Bankdrücken: 1 Satz Brust, je 0,5 Trizeps und Schultern).
 * Grundlage: rund 10 Sätze je Muskel und Woche sind eine gute Dosis (ACSM 2026), mehr bringt
 * mehr, aber mit immer kleinerem Zusatznutzen (Pelland u. a.). Kleine Muskeln brauchen direkt
 * weniger, weil sie bei Grundübungen mitarbeiten.
 */
export const MUSCLES: ReadonlyArray<{ id: MuscleId; label: string; weekly: number }> = [
  { id: 'brust', label: 'Brust', weekly: 12 },
  { id: 'ruecken', label: 'Rücken', weekly: 12 },
  { id: 'schultern', label: 'Schultern', weekly: 10 },
  { id: 'bizeps', label: 'Bizeps', weekly: 8 },
  { id: 'trizeps', label: 'Trizeps', weekly: 8 },
  { id: 'quads', label: 'Oberschenkel vorn', weekly: 10 },
  { id: 'hams', label: 'Oberschenkel hinten', weekly: 10 },
  { id: 'po', label: 'Po', weekly: 8 },
  { id: 'waden', label: 'Waden', weekly: 8 },
  { id: 'bauch', label: 'Bauch', weekly: 6 },
]

export const SETPLAN = {
  /** 2 bis 4 Sätze je Übung: danach lohnt sich eher eine zweite Übung */
  minSets: 2,
  maxSets: 4,
  /** Standard für Übungen, die du selbst dazunimmst */
  defaultSets: 3,
  /** Von Hand einstellbar */
  handMax: 10,
  /** Über etwa 11 Sätzen je Muskel in einer Einheit ist kaum Zusatznutzen messbar (Remmert u. a.) */
  sessionCap: 10,
  /** Arbeitssätze je Einheit */
  maxPerSession: 18,
  helperShare: 0.5,
  /** Der Generator darf bei genug Zeit so weit über das Wochenziel gehen (bis zur Obergrenze je Einheit) */
  generatorRoom: 1.6,
  /** Muskelaufbau braucht am meisten, Halten geht mit deutlich weniger */
  goalFactor: { muscle: 1, endurance: 0.7, maintain: 0.5 },
  /** Zeitschätzung: Dauer eines Satzes und Ankommen plus Aufwärmen */
  setSec: 40,
  warmupMin: 5,
  /** Cardio im Plan, in Minuten */
  cardioMin: 5,
  cardioDefault: 10,
  runDefault: 30,
  cardioMax: 180,
  /** Wert für „offen“: ohne festes Ende, steht am Regler hinter dem Maximum */
  cardioOpen: 185,
} as const

interface Trains {
  main: MuscleId[]
  side?: MuscleId[]
  /** Bewegungsart. Der Generator nimmt jede Art nur einmal, damit sich Übungen nicht doppeln. */
  move: string
}

const t = (move: string, main: MuscleId[], side: MuscleId[] = []): Trains => ({ move, main, side })

export const TRAINS: Record<string, Trains> = {
  bankdruecken: t('druck', ['brust'], ['trizeps', 'schultern']),
  'kurzhantel-bank': t('druck', ['brust'], ['trizeps', 'schultern']),
  brustpresse: t('druck', ['brust'], ['trizeps', 'schultern']),
  liegestuetze: t('druck', ['brust'], ['trizeps', 'schultern']),
  schraegbank: t('schraeg', ['brust'], ['trizeps', 'schultern']),
  dips: t('dips', ['brust'], ['trizeps', 'schultern']),
  fliegende: t('fliegen', ['brust']),
  butterfly: t('fliegen', ['brust']),
  rudern: t('rudern', ['ruecken'], ['bizeps']),
  kabelrudern: t('rudern', ['ruecken'], ['bizeps']),
  'kurzhantel-rudern': t('rudern', ['ruecken'], ['bizeps']),
  latziehen: t('zug', ['ruecken'], ['bizeps']),
  klimmzuege: t('zug', ['ruecken'], ['bizeps']),
  ueberzuege: t('ueberzug', ['ruecken']),
  schulterdruecken: t('ueberkopf', ['schultern'], ['trizeps']),
  'kurzhantel-schulter': t('ueberkopf', ['schultern'], ['trizeps']),
  seitheben: t('seit', ['schultern']),
  'face-pulls': t('hinten', ['schultern'], ['ruecken']),
  'reverse-fly': t('hinten', ['schultern'], ['ruecken']),
  bizepscurls: t('curl', ['bizeps']),
  'scott-curls': t('scott', ['bizeps']),
  hammercurls: t('hammer', ['bizeps']),
  trizepsdruecken: t('pushdown', ['trizeps']),
  'french-press': t('trizeps-ueberkopf', ['trizeps']),
  'trizeps-ueberkopf': t('trizeps-ueberkopf', ['trizeps']),
  'enges-bankdruecken': t('eng', ['trizeps'], ['brust', 'schultern']),
  kniebeuge: t('beuge', ['quads', 'po']),
  hackenschmidt: t('beuge', ['quads', 'po']),
  beinpresse: t('presse', ['quads', 'po']),
  ausfallschritte: t('einbeinig', ['quads', 'po'], ['hams']),
  'bulgarische-kniebeuge': t('einbeinig', ['quads', 'po'], ['hams']),
  beinstrecker: t('strecker', ['quads']),
  rdl: t('huefte', ['hams', 'po']),
  kreuzheben: t('huefte', ['hams', 'po'], ['ruecken', 'quads']),
  'hip-thrust': t('hueftheben', ['po'], ['hams']),
  beinbeuger: t('beuger', ['hams']),
  wadenheben: t('waden', ['waden']),
  'wadenheben-sitzend': t('waden-sitzend', ['waden']),
  'kurzhantel-schraegbank': t('schraeg', ['brust'], ['trizeps', 'schultern']),
  't-hantel-rudern': t('rudern', ['ruecken'], ['bizeps']),
  'klimmzuege-untergriff': t('zug', ['ruecken'], ['bizeps']),
  'seitheben-sitzend': t('seit', ['schultern']),
  'seitheben-vorgebeugt': t('hinten', ['schultern'], ['ruecken']),
  'seitheben-schraegbank': t('hinten', ['schultern'], ['ruecken']),
  'langhantel-curls': t('curl', ['bizeps']),
  'sz-curls': t('curl', ['bizeps']),
  'curls-eingedreht': t('curl', ['bizeps']),
  'trizeps-seil': t('pushdown', ['trizeps']),
  'donkey-wadenheben': t('waden', ['waden']),
  'toes-to-bar': t('beinheben', ['bauch']),
  'russian-twist': t('drehen', ['bauch']),
  situps: t('crunch', ['bauch']),
  'beine-anheben': t('beinheben', ['bauch']),
  'knie-anheben': t('beinheben', ['bauch']),
  plank: t('halten', ['bauch']),
  'hanging-leg-raise': t('beinheben', ['bauch']),
  'cable-crunch': t('crunch', ['bauch']),
  crunches: t('crunch', ['bauch']),
}

const BY_GROUP: Partial<Record<Exercise['group'], MuscleId[]>> = {
  Brust: ['brust'], Rücken: ['ruecken'], Schultern: ['schultern'], Arme: ['bizeps', 'trizeps'], Beine: ['quads', 'hams'], Core: ['bauch'],
}

/** Eigene Übungen kennen nur ihre Muskelgruppe. */
export const trainsOf = (ex: Pick<Exercise, 'id' | 'group'>): Trains =>
  TRAINS[ex.id] ?? { move: ex.id, main: BY_GROUP[ex.group] ?? [], side: [] }
