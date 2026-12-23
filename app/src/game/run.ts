import { PR } from '../config/balance'
import { CARD_BY_ID, unlockedCards, type CardType } from '../config/draft'
import { RELICS, RUN, type RunPhase } from '../config/run'
import type { DeckCard, SetRecord } from '../db/types'
import { pickWeighted } from './draft'
import { epley1RM } from './strength'
import type { Suggestion } from './suggest'

export const RUN_DAYS = RUN.weeks.length * RUN.weekDays

export interface RunMoment {
  /** 1 bis 5 */
  week: number
  phase: RunPhase
  name: string
  text: string
  rir: number
  /** Tage bis zum Ende dieser Run-Woche, heute eingerechnet */
  daysLeft: number
}

/** Wo steht der Run an diesem Tag? null = noch nicht begonnen oder schon vorbei. */
export function runMoment(startDay: number, day: number): RunMoment | null {
  const d = day - startDay
  if (d < 0 || d >= RUN_DAYS) return null
  const i = Math.floor(d / RUN.weekDays)
  return { week: i + 1, ...RUN.weeks[i], daysLeft: RUN.weekDays - (d % RUN.weekDays) }
}

/** Erster und letzter Tag einer Run-Woche (1 bis 5). */
export const weekRange = (startDay: number, week: number) => ({
  from: startDay + (week - 1) * RUN.weekDays,
  to: startDay + week * RUN.weekDays - 1,
})
export const phaseWeek = (phase: RunPhase) => RUN.weeks.findIndex((w) => w.phase === phase) + 1

/* ---------- Boss: deine alte Bestleistung ---------- */

/** Bestes geschätztes 1RM. Aufwärmsätze und Sätze mit zu vielen Wiederholungen zählen nicht. */
export const bestOneRm = (sets: readonly SetRecord[]): number =>
  sets.reduce((a, s) => (s.warmup || s.weightKg <= 0 || s.reps > PR.maxRepsFor1RM ? a : Math.max(a, epley1RM(s.weightKg, s.reps))), 0)

/** Das kleinste Gewicht, das mit den Boss-Wiederholungen die alte Bestleistung schlägt. */
export function bossTarget(startBest: number, stepKg: number): { weightKg: number; reps: number } {
  const step = stepKg > 0 ? stepKg : 2.5
  const exact = startBest / (1 + RUN.bossReps / 30)
  // Kleine Toleranz gegen Rundungsfehler, sonst könnte ein exakter Treffer als "darüber" gelten.
  return { weightKg: (Math.floor(exact / step + 1e-6) + 1) * step, reps: RUN.bossReps }
}

/** Lebenspunkte 100 bis 0. Null erst, wenn die alte Bestleistung übertroffen ist. */
export function bossHp(score: number, startBest: number): number {
  if (bossOutcome(score, startBest) === 'won') return 0
  const share = startBest > 0 ? score / startBest : 0
  return Math.max(1, Math.min(100, Math.round((100 * (1 - share)) / (1 - RUN.hpFromShare))))
}

export type BossOutcome = 'none' | 'stood' | 'won'
export function bossOutcome(score: number, startBest: number): BossOutcome {
  if (startBest <= 0 || score <= 0) return 'none'
  if (score > startBest + 1e-6) return 'won'
  return score >= startBest * RUN.standShare ? 'stood' : 'none'
}

/** Abschluss-Truhe. Auch ohne Boss-Versuch gibt es etwas, wenn genug trainiert wurde. */
export function runChest(workouts: number, outcome: BossOutcome): 'wood' | 'silver' | 'gold' | null {
  if (workouts < RUN.minWorkouts) return null
  return outcome === 'won' ? 'gold' : outcome === 'stood' ? 'silver' : 'wood'
}

/* ---------- Deck, Belohnungen, Relikte ---------- */

export const starterDeck = (): DeckCard[] => RUN.starter.map((id) => ({ id }))

const shuffleTake = <T,>(list: readonly T[], n: number, rnd: () => number): T[] => {
  const pool = [...list]
  const out: T[] = []
  while (out.length < n && pool.length) out.push(...pool.splice(Math.min(pool.length - 1, Math.floor(rnd() * pool.length)), 1))
  return out
}

/**
 * Drei Möglichkeiten nach einem Plan-Workout: 'new:<Karte>' oder 'plus:<Karte>' (verbessern).
 * `avoid` = Möglichkeiten aus noch offenen Belohnungen, damit nichts doppelt angeboten wird.
 */
export function drawRewards(deck: readonly DeckCard[], runsDone: number, rnd: () => number, avoid: readonly string[] = []): string[] {
  const has = new Set(deck.map((c) => c.id))
  let fresh = unlockedCards(runsDone).filter((c) => !has.has(c.id) && !avoid.includes(`new:${c.id}`))
  const plus = deck.filter((c) => !c.plus && CARD_BY_ID[c.id] && !avoid.includes(`plus:${c.id}`))
  const upgrades = Math.min(plus.length, Math.max(RUN.rewardUpgrades, RUN.rewardOptions - fresh.length))
  const out: string[] = []
  while (out.length < RUN.rewardOptions - upgrades && fresh.length) {
    const c = pickWeighted(fresh, rnd)
    fresh = fresh.filter((x) => x.id !== c.id)
    out.push(`new:${c.id}`)
  }
  return [...out, ...shuffleTake(plus, upgrades, rnd).map((c) => `plus:${c.id}`)]
}

/** Wendet eine gewählte Belohnung auf das Deck an. */
export function applyReward(deck: readonly DeckCard[], option: string): DeckCard[] {
  const [kind, id] = option.split(':')
  if (kind === 'plus') return deck.map((c) => (c.id === id ? { ...c, plus: true } : c))
  return deck.some((c) => c.id === id) ? [...deck] : [...deck, { id }]
}

export const drawRelics = (owned: readonly string[], rnd: () => number): string[] =>
  shuffleTake(RELICS.filter((r) => !owned.includes(r.id)).map((r) => r.id), RUN.relicOptions, rnd)

/* ---------- Kombos ---------- */

export const comboSize = (trainingDays: number) => Math.max(RUN.comboMin, Math.min(RUN.comboSize, trainingDays))

/** Zählt erfüllte Karten je Typ. `done` = der Typ, der die Kombo geschafft hat. */
export function comboState(cardIds: readonly string[], size: number): { count: Record<CardType, number>; done: CardType | null } {
  const count: Record<CardType, number> = { technik: 0, kraft: 0, fokus: 0 }
  for (const id of cardIds) if (CARD_BY_ID[id]) count[CARD_BY_ID[id].type]++
  const done = (Object.keys(count) as CardType[]).find((t) => count[t] >= size) ?? null
  return { count, done }
}

/* ---------- Relikt Geduld ---------- */

/**
 * Mehr Gewicht nur, wenn auch die Einheit davor schon so weit war. Sonst bleibt es beim alten Gewicht
 * am oberen Ende der Wiederholungen. `before` = Vorschlag, der sich aus der vorletzten Einheit ergab.
 */
export function withPatience(next: Suggestion | null, before: Suggestion | null, last: ReadonlyArray<{ weightKg: number; reps: number }>): Suggestion | null {
  if (next?.kind !== 'more-weight') return next
  if (before?.kind === 'more-weight' && Math.abs(before.weightKg - next.weightKg) < 1e-6) return next
  const weightKg = Math.max(...last.map((s) => s.weightKg))
  return { weightKg, reps: Math.min(...last.filter((s) => s.weightKg === weightKg).map((s) => s.reps)), kind: 'hold' }
}
