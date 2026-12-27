import { MinutesSlider } from '../../ui/MinutesSlider'
import { motion, AnimatePresence } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getExercise } from '../../config/exercises'
import { BodyFigure } from '../../ui/BodyFigure'
import { BodyPicture } from '../../ui/BodyPicture'
import { bodyMap, hiddenInPicture } from '../../game/bodyMap'
import { AUTOREG, CARDIO_MIN_PER_KM, DELOAD, PROGRESSION, RUN_KG_PER_KM } from '../../config/balance'
import { db } from '../../db/db'
import { BLOCK, MINE, ORE_BY_ID, ORES } from '../../config/mine'
import { bestRecords } from '../../game/celebrate'
import type { PersonalRecord } from '../../game/pr'
import { useStock } from '../../db/mine'
import { adjustNext, type Adjustment } from '../../game/autoreg'
import { addBags, blockReward, cardioFactor, haulOf, hitBlock, isWarden, materialIndex, mineFactor, saleLines, wardenFalls, type OreBag } from '../../game/mine'
import { formatMoney } from '../../game/money'
import { mineSound } from '../../lib/mineSound'
import { OreIcon } from '../../ui/mine/OreIcon'
import { BlockHit, BlockStrip, type BlockHitData } from '../../ui/mine/Block'
import { lightWorkoutIds } from '../../db/insights'
import { dayNumber } from '../../lib/date'
import { deloadTarget, inDeload } from '../../game/deload'
import { recommendedRest } from '../../game/rest'
import { alreadyWarm, warmupPlan } from '../../game/warmup'
import { useQuestSnapshot } from '../../db/history'
import { useProfile } from '../../db/settings'
import type { Exercise } from '../../config/exercises'
import type { SetRecord, Settings, WorkoutRecord } from '../../db/types'
import {
  addExerciseToWorkout, dropExercise, reorderWorkout, setGoalOf, setWorkoutGoal, swapExerciseInWorkout, deleteSet, discardWorkout, finishWorkout, getExerciseHistory, lastSessionSets, logSet,
  useExerciseHistory, useStreak, useToday, useWorkoutSets,
} from '../../db/workouts'
import { ghostDelta, ghostFor, type Ghost } from '../../game/ghost'
import { levelFromXp } from '../../game/level'
import { epley1RM, isEndurance, machineKm, paceSecPerKm, setVolume } from '../../game/strength'
import { detectStall, suggestNext } from '../../game/suggest'
import { gained, meetsGoal, trail, type GoalTarget } from '../../game/nextGoal'
import {
  displayToKm, formatClock, formatPace, formatVolume, formatWeight, fromDisplayWeight, fmt, kmToDisplay,
  stepInKg, toDisplayWeight, weightStepDisplay,
} from '../../lib/format'
import { buzz } from '../../lib/haptics'
import { Celebration, type CelebrationData } from '../../ui/Celebration'
import { GoalHit, TargetIcon, type GoalHitData } from '../../ui/GoalHit'
import { Sheet } from '../../ui/Sheet'
import { Stepper } from '../../ui/controls'
import { SETPLAN } from '../../config/muscles'
import { isOpen as openCardio, minutesOf, nextOpen, postpone } from '../../game/setplan'
import { BossBar } from '../../ui/BossBar'
import { PlateRow } from '../../ui/PlateRow'
import { XpBar } from '../../ui/XpBar'
import { BigStepper } from './BigStepper'
import { ExercisePicker } from './ExercisePicker'
import { RestCard, type RestState } from './RestCard'

/** Ein Satz, dessen Feier noch aussteht */
interface PendingSet {
  setId: number
  /** Schläge auf den Riesenblock durch diesen Satz */
  hits: number
  ores: OreBag
  vein: boolean
  prs: PersonalRecord[]
  bigMoment: boolean
  xp: number
  xpBefore: number
  xpAfter: number
  goal?: GoalHitData
}

/** Je Workout die Sätze der laufenden Übung. Außerhalb der Ansicht, damit ein Seitenwechsel nichts verschluckt. */
const pending = new Map<number, { exerciseId: string; sets: PendingSet[] }>()

/** Schutz vor versehentlichem Doppeltipp auf "Satz abschließen" */
const DOUBLE_TAP_MS = 500

const SUGGEST_NOTE = {
  'more-weight': 'Zeit für mehr Gewicht',
  'more-reps': 'Mehr Wiederholungen als letztes Mal',
  hold: 'Letztes Mal war es am Limit, halte das Niveau',
  'less-weight': 'Etwas leichter, saubere Wiederholungen zuerst',
} as const

const ADJUST_NOTE = {
  up: 'war leicht, da geht mehr',
  down: 'war zu schwer, so bleibt es sauber',
  same: 'Gewicht passt',
} as const

/** Aufwärmsätze gibt es nur bei Grundübungen mit Gewicht. */
const warmStepsFor = (e: Exercise, workKg: number) =>
  e.type === 'compound' && !e.bodyKg && !e.timed ? warmupPlan(workKg, e.stepKg) : []

const RIR_LABEL = ['0', '1', '2', '3', '4+']

/** Wie viele Wiederholungen wären noch gegangen? Das steuert den nächsten Vorschlag. */
function EffortPicker({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div className="effort" role="radiogroup" aria-label="Wie viele Wiederholungen wären noch gegangen?">
      <span>Wie viele wären noch gegangen?</span>
      <div className="effort-row">
        {RIR_LABEL.map((label, v) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={value === v}
            aria-label={v === 0 ? 'Keine mehr, bis ans Versagen' : v === PROGRESSION.maxRir ? 'Vier oder mehr' : `${v} ${v === 1 ? 'Wiederholung' : 'Wiederholungen'}`}
            onClick={() => onChange(value === v ? null : v)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Geist-Rennen: dein Satz von früher gegen das, was gerade eingestellt ist. Nie ein Vorwurf. */
function GhostChip({ ghost, weightKg, reps, s, timed }: { ghost: Ghost; weightKg: number; reps: number; s: Settings; timed: boolean }) {
  const d = ghostDelta(weightKg, reps, ghost)
  const g = ghost.set
  const what = g.weightKg > 0 ? `${formatWeight(g.weightKg, s.weightUnit)} × ${g.reps}` : `${g.reps} ${timed ? 's' : 'Wdh.'}`
  const ahead = d > 0.4
  const level = Math.abs(d) <= 0.4
  return (
    <div className={`ghost-chip ${ahead ? 'ahead' : ''}`} role="status">
      <span aria-hidden="true">👻</span>
      <span>
        {ghost.label}: <strong>{what}</strong>
        {' · '}
        {ahead ? `du liegst ${fmt(d)} % vorn` : level ? 'gleichauf' : `noch ${fmt(Math.abs(d))} % bis dahin`}
      </span>
    </div>
  )
}

export function ActiveWorkout({ workout, settings: s }: { workout: WorkoutRecord; settings: Settings }) {
  const nav = useNavigate()
  const wid = workout.id!
  const sets = useWorkoutSets(wid)
  const profile = useProfile()
  const streak = useStreak()
  const today = useToday()
  const boss = useQuestSnapshot(today)?.boss
  const stock = useStock(today)
  const [hit, setHit] = useState<{ id: number; text: string } | null>(null)
  const [swap, setSwap] = useState(false)
  const [block, setBlock] = useState<BlockHitData | null>(null)
  const [menu, setMenu] = useState(false)
  /** Übung, bei der über das Ziel hinaus noch ein Satz gemacht wird */
  const [extraFor, setExtraFor] = useState<string | null>(null)
  const [later, setLater] = useState<string | null>(null)

  const [idx, setIdx] = useState(0)
  const count = workout.exerciseIds.length
  const i = Math.min(idx, Math.max(0, count - 1))
  const exId = workout.exerciseIds[i]
  const ex = exId ? getExercise(exId) : null
  const isRun = ex?.type === 'run'
  /** Cardio-Gerät: nur Minuten, keine Strecke */
  const minutesOnly = !!ex?.minutesOnly
  const runWord = minutesOnly ? 'Cardio' : 'Lauf'
  const history = useExerciseHistory(exId)
  const ghost = history && ex && !isRun ? ghostFor(history, ex.id, wid, workout.startedAt) : null
  const haul = haulOf(workout, sets, stock?.oreMult ?? 1, stock?.mine.depth ?? 0, stock?.furnace)
  const [lightIds, setLightIds] = useState<ReadonlySet<number>>(() => new Set())
  const lightNow = inDeload(profile?.deloads, dayNumber(workout.startedAt))
  const stall = history && ex && !isRun && !lightNow ? detectStall(history.filter((x) => !lightIds.has(x.workoutId)), wid) : null

  const [weightKg, setWeightKg] = useState(0)
  const [reps, setReps] = useState(8)
  const [distanceKm, setDistanceKm] = useState(5)
  const [durationSec, setDurationSec] = useState(1800)
  const [warmup, setWarmup] = useState(false)
  const [rir, setRir] = useState<number | null>(null)
  const [workTarget, setWorkTarget] = useState<{ weightKg: number; reps: number } | null>(null)
  /** Anpassung nach dem letzten Arbeitssatz, 'ask' = Tank-Angabe fehlt */
  const [adjust, setAdjust] = useState<Adjustment | 'ask' | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [rest, setRest] = useState<RestState | null>(null)
  const [picker, setPicker] = useState(false)
  const [panel, setPanel] = useState<'status' | 'sets' | 'list' | null>(null)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [flash, setFlash] = useState(0)
  const [fly, setFly] = useState<{ id: number; text: string } | null>(null)
  const [party, setParty] = useState<CelebrationData | null>(null)
  /** Ziel vom letzten Mal für die gezeigte Übung */
  const [target, setTarget] = useState<(GoalTarget & { id: string }) | null>(null)
  const [goalHit, setGoalHit] = useState<GoalHitData | null>(null)
  /** Hiebe auf den kleinen Block oben */
  const [strike, setStrike] = useState(0)
  /** Workout wird beendet, sobald die letzte Feier vorbei ist */
  const [leaving, setLeaving] = useState(false)
  const busy = useRef(false)
  /** Übungen, bei denen das Aufwärmen übersprungen wurde */
  const noWarm = useRef(new Set<string>())

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const setText = (x: Pick<SetRecord, 'weightKg' | 'reps'>, id: string) => {
    const e = getExercise(id)
    const amount = e.timed ? `${x.reps} s` : `${x.reps}`
    if (x.weightKg === 0 && (e.stepKg === 0 || e.bodyKg)) return e.timed ? amount : `${amount} Wdh.`
    return `${e.bodyKg ? '+' : ''}${formatWeight(x.weightKg, s.weightUnit)} × ${amount}`
  }

  /** Nächster Satz nach `set`. In leichten Wochen wird nicht angepasst. */
  const nextAfter = (id: string, set: Pick<SetRecord, 'weightKg' | 'reps' | 'rir'>, targetRir = AUTOREG.targetRir): Adjustment | 'ask' | null => {
    const e = getExercise(id)
    if (lightNow || e.timed || e.type === 'run') return null
    return adjustNext({ set, type: e.type, goal: s.goal, stepKg: stepInKg(e.stepKg, s.weightUnit), targetRir, bodyKg: e.bodyKg }) ?? 'ask'
  }

  // Beim Zurückkommen gleich zur ersten offenen Übung
  useEffect(() => {
    void db.sets.where('workoutId').equals(wid).toArray().then((all) => {
      const k = workout.exerciseIds.findIndex((id) => all.filter((x) => x.exerciseId === id && !x.warmup).length < setGoalOf(workout, id))
      if (k > 0) setIdx(k)
    })
    // Nur einmal beim Öffnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Startwerte: Werte aus diesem Workout, sonst Vorschlag aus der letzten Einheit, sonst Standard.
  useEffect(() => {
    if (!exId) return
    const e = getExercise(exId)
    let alive = true
    setTarget(null)
    void Promise.all([getExerciseHistory(exId), lightWorkoutIds(db), db.sets.where('workoutId').equals(wid).toArray()]).then(([all, light, here]) => {
      if (!alive) return
      setLightIds(light)
      const current = all.filter((x) => x.workoutId === wid && !x.warmup)
      // Gewichte aus leichten Wochen sind keine Grundlage für den nächsten Vorschlag.
      const previous = lastSessionSets(all.filter((x) => !light.has(x.workoutId) || x.workoutId === wid), wid)
      const latest: SetRecord | undefined = current[current.length - 1] ?? previous[previous.length - 1]
      setWarmup(false)
      setRir(null)
      setAdjust(null)
      if (e.type === 'run') {
        setHint(null)
        const min = workout.cardioMin?.[exId]
        // „offen“ gibt keine Zeit vor
        const planned = min && min < SETPLAN.cardioOpen ? min : undefined
        const pace = latest?.distanceKm && latest.durationSec ? latest.durationSec / latest.distanceKm : CARDIO_MIN_PER_KM * 60
        setDurationSec(planned ? planned * 60 : latest?.durationSec ?? (e.minutesOnly ? SETPLAN.cardioDefault : SETPLAN.runDefault) * 60)
        setDistanceKm(planned ? Math.max(0.5, Math.round((planned * 60 * 2) / pace) / 2) : latest?.distanceKm ?? 5)
        return
      }
      const step = stepInKg(e.stepKg, s.weightUnit)
      const next = suggestNext(previous, e.type, s.goal, step, e.timed)
      const adj = current.length && latest ? nextAfter(exId, latest) : null
      setAdjust(adj)
      const lightGoal = lightNow ? deloadTarget(previous, e.stepKg, DELOAD.suggestedLoad) : null
      setTarget(next && !lightGoal ? { id: exId, weightKg: next.weightKg, reps: next.reps } : null)
      const start = current.length ? (adj && adj !== 'ask' ? adj : latest) : (lightGoal ?? next ?? latest)
      setHint(
        lightGoal
          ? `Leichte Woche: ${setText(lightGoal, exId)} · etwa ${Math.round(DELOAD.suggestedLoad * 100)} % deines letzten Gewichts, saubere Technik`
          : next
            ? SUGGEST_NOTE[next.kind]
            : null,
      )
      const w0 = start?.weightKg ?? e.startKg
      const r0 = start?.reps ?? (e.timed ? 30 : 8)
      setWorkTarget({ weightKg: w0, reps: r0 })
      // Erste schwere Übung für einen Muskel: der nächste Aufwärmsatz ist gleich eingestellt
      const trained = here.filter((x) => !x.warmup && x.exerciseId !== exId).map((x) => x.exerciseId)
      const step1 = current.length || noWarm.current.has(exId) || alreadyWarm(exId, trained)
        ? undefined
        : warmStepsFor(e, w0)[here.filter((x) => x.warmup && x.exerciseId === exId).length]
      setWarmup(!!step1)
      setWeightKg(step1?.weightKg ?? w0)
      setReps(step1?.reps ?? r0)
    })
    return () => {
      alive = false
    }
    // Nur beim Wechsel der Übung vorbelegen, nie während der Eingabe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exId, lightNow])

  const lastTime = history && exId ? lastSessionSets(history, wid) : []
  const setLine = (x: SetRecord) => {
    if (!x.distanceKm && x.durationSec) return `${formatClock(x.durationSec)} min`
    if (x.distanceKm) return `${fmt(kmToDisplay(x.distanceKm, s.distanceUnit))} ${s.distanceUnit} · ${formatClock(x.durationSec ?? 0)} · ${formatPace(paceSecPerKm(x.durationSec ?? 0, x.distanceKm), s.distanceUnit)}`
    return `${setText(x, x.exerciseId)}${typeof x.rir === 'number' ? ` · ${x.rir >= PROGRESSION.maxRir ? '4+' : x.rir} übrig` : ''}`
  }
  const exSets = sets.filter((x) => x.exerciseId === exId)
  const chipText = (x: SetRecord) => {
    if (!x.distanceKm && x.durationSec) return `${Math.round(x.durationSec / 60)} min`
    if (x.distanceKm) return `${fmt(kmToDisplay(x.distanceKm, s.distanceUnit))} ${s.distanceUnit}`
    return setText(x, x.exerciseId)
  }
  const goalText = (id: string) => {
    const cardio = { id, min: workout.cardioMin?.[id] }
    if (getExercise(id).type === 'run') return `${getExercise(id).minutesOnly ? '' : 'Lauf, '}${openCardio(cardio) ? 'offen' : `${minutesOf(cardio)} min`}`
    const n = setGoalOf(workout, id)
    const left = n - sets.filter((x) => x.exerciseId === id && !x.warmup).length
    return left < n ? `Noch ${left} von ${n} Sätzen` : `${n} ${n === 1 ? 'Satz' : 'Sätze'}`
  }
  const working = sets.filter((x) => !x.warmup)
  const totalVolume = working.reduce((a, x) => a + setVolume(x.weightKg, x.reps), 0)

  const stepW = ex ? weightStepDisplay(ex.stepKg, s.weightUnit) : 2.5
  const changeWeight = (dir: 1 | -1) => {
    const shown = toDisplayWeight(weightKg, s.weightUnit)
    setWeightKg(fromDisplayWeight(Math.max(0, shown + dir * stepW), s.weightUnit))
  }
  const repStep = ex?.timed ? 5 : 1
  const distStep = s.distanceUnit === 'km' ? 0.5 : 0.25
  const changeDistance = (dir: 1 | -1) => {
    const shown = kmToDisplay(distanceKm, s.distanceUnit)
    setDistanceKm(displayToKm(Math.max(0.25, Math.round((shown + dir * distStep) * 100) / 100), s.distanceUnit))
  }

  const entry = ex && {
    workoutId: wid,
    exerciseId: ex.id,
    ...(isRun ? { warmup: false, weightKg: 0, reps: 0, durationSec, ...(minutesOnly ? {} : { distanceKm }) } : { warmup, weightKg, reps, ...(!warmup && rir !== null ? { rir } : {}) }),
  }

  const onLog = async () => {
    if (!ex || !entry || busy.current) return
    busy.current = true
    setTimeout(() => (busy.current = false), DOUBLE_TAP_MS)
    buzz(s.haptics, 25)
    mineSound(s.sound, 'pick', { rate: 0.95 + Math.random() * 0.1 })
    // Sofortige Rückmeldung, ohne auf die Datenbank zu warten: Blitz, Pausentimer, Aufwärm-Schalter.
    setFlash((f) => f + 1)
    if (ex.type !== 'run') {
      const adv = recommendedRest({ baseSec: s.restSeconds[ex.type], reps, rir: warmup ? null : rir, warmup, timed: ex.timed })
      setRest({ endsAt: Date.now() + adv.sec * 1000, total: adv.sec, note: `${adv.note} (${formatClock(adv.sec)})` })
    }
    const damage = isRun ? (minutesOnly ? machineKm({ durationSec }) : distanceKm) * RUN_KG_PER_KM : warmup ? 0 : setVolume(weightKg, reps)
    // Nach einem Aufwärmsatz der nächste, nach dem letzten das Arbeitsgewicht
    const nextWarm = warmup ? warmSteps[warmDone + 1] : undefined
    const upcoming = nextWarm ?? (warmup ? workTarget : null)
    if (upcoming) {
      setWeightKg(upcoming.weightKg)
      setReps(upcoming.reps)
    }
    if (!isRun && !warmup) {
      // Direkt den nächsten Satz einstellen. Der Tank wird je Satz neu abgefragt, ein alter Wert würde falsch rechnen.
      const adj = nextAfter(ex.id, { weightKg, reps, ...(rir !== null ? { rir } : {}) })
      setAdjust(adj)
      setRir(null)
      if (adj && adj !== 'ask') {
        setWeightKg(adj.weightKg)
        setReps(adj.reps)
        setWorkTarget({ weightKg: adj.weightKg, reps: adj.reps })
      } else setWorkTarget({ weightKg, reps })
    }
    setWarmup(!!nextWarm)
    setExtraFor(null)
    setLater(null)
    // Ziel vom letzten Mal: zählt je Übung und Workout einmal
    const reached = !isRun && !warmup && target?.id === ex.id && !exSets.some((x) => x.goal) && meetsGoal({ weightKg, reps }, target)
    const done = reached ? { ...entry, goal: true as const } : entry
    const r = await logSet(done)
    if (damage > 0) {
      setHit({ id: r.setId, text: formatWeight(damage, s.weightUnit) })
      setTimeout(() => setHit((h) => (h?.id === r.setId ? null : h)), 1200)
    }
    // Derselbe feste Zufall wie bei der Abrechnung: was hier gezeigt wird, liegt nachher auch im Lager
    const logged: SetRecord = { ...done, id: r.setId, loggedAt: r.loggedAt, prs: r.prs.map((p) => p.type) }
    const grown = haulOf(workout, [...sets, logged], stock?.oreMult ?? 1, stock?.mine.depth ?? 0, stock?.furnace)
    const found = grown.bySet.get(r.setId)
    if (found) setStrike((n) => n + 1)
    if (r.xp.total > 0) setFly({ id: r.setId, text: `+${r.xp.total} XP` })
    const group = pending.get(wid)?.exerciseId === ex.id ? pending.get(wid)! : { exerciseId: ex.id, sets: [] }
    group.sets.push({
      setId: r.setId, hits: grown.hits - haul.hits, ores: found?.ores ?? {}, vein: !!found?.vein,
      prs: r.prs, bigMoment: r.bigMoment, xp: r.xp.total, xpBefore: r.xpBefore, xpAfter: r.xpAfter,
      ...(reached ? { goal: goalData(ex, logged) } : {}),
    })
    pending.set(wid, group)
    // Gefeiert wird erst, wenn die Übung geschafft ist
    if (!entry.warmup && sets.filter((x) => x.exerciseId === ex.id && !x.warmup).length + 1 >= setGoalOf(workout, ex.id)) celebrate(grown.hits)
  }

  const goalData = (e: Exercise, set: SetRecord): GoalHitData => {
    const past = trail((history ?? []).filter((x) => !lightIds.has(x.workoutId)), wid, 2)
    const more = gained(set, past[past.length - 1])
    const day = (at: number) => new Date(at).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })
    const short = (x: SetRecord) => (x.weightKg > 0 ? `${fmt(toDisplayWeight(x.weightKg, s.weightUnit))} × ${x.reps}` : e.timed ? `${x.reps} s` : `${x.reps}`)
    return {
      id: set.id!, exercise: e.name, value: setText(set, e.id), bonus: MINE.goalBonus,
      note: !more ? 'Niveau gehalten'
        : 'weightKg' in more ? `${formatWeight(more.weightKg, s.weightUnit)} mehr als letztes Mal`
        : `${more.reps} ${e.timed ? (more.reps === 1 ? 'Sekunde' : 'Sekunden') : more.reps === 1 ? 'Wiederholung' : 'Wiederholungen'} mehr als letztes Mal`,
      steps: [...past.map((x) => ({ text: short(x), day: day(x.loggedAt) })), { text: short(set), day: 'Heute' }],
      ore: mineFactor(workout) > 0 && stock ? ORES[stock.mine.depth].id : undefined,
    }
  }

  /** Alles Gesammelte auf einmal: erst die Hiebe auf den Block, danach Rekorde und Level-Up. */
  const celebrate = (workoutHits: number) => {
    const group = pending.get(wid)
    if (!group) return false
    pending.delete(wid)
    const e = getExercise(group.exerciseId)
    const all = group.sets
    if (!all.length) return false
    const added = all.reduce((a, x) => a + x.hits, 0)
    const ores = addBags(...all.map((x) => x.ores))
    const xp = all.reduce((a, x) => a + x.xp, 0)
    const xpBefore = all[0].xpBefore
    const xpAfter = all[all.length - 1].xpAfter
    let shown = false
    if (stock && added > 0) {
      const to = (stock.mine.blockHits ?? 0) + workoutHits
      const from = Math.max(0, to - added)
      const broken = Math.floor(to / BLOCK.hits) - Math.floor(from / BLOCK.hits)
      const bonus = blockReward(broken, cardioFactor(workout), stock.oreMult, stock.mine.depth)
      const base = (stock.mine.blocks ?? 0) + Math.floor(from / BLOCK.hits)
      const warden = isWarden(base) || wardenFalls(base, broken)
      const gain = (bag: OreBag) => Object.entries(bag).map(([oreId, n]) => `+${formatMoney(n)} ${ORE_BY_ID[oreId]?.name}`)
      setBlock({
        id: all[all.length - 1].setId, tier: stock.mine.depth, pick: materialIndex(stock.mine.ups.pick ?? 1),
        before: from % BLOCK.hits, after: broken > 0 ? BLOCK.hits : to % BLOCK.hits, broke: broken > 0, warden,
        swings: Math.min(5, all.filter((x) => x.hits > 0).length),
        title: all.some((x) => x.vein) ? 'Goldader!' : undefined,
        lines: broken > 0 ? [...gain(bonus), ...(wardenFalls(base, broken) ? ['Silberkiste mit Schatz'] : []), 'Liegt nach dem Workout im Lager'] : [...gain(ores), `+${xp} XP`],
      })
      shown = true
    }
    const record = all.some((x) => x.bigMoment)
    const goal = all.find((x) => x.goal)?.goal
    if (record || levelFromXp(xpAfter).level > levelFromXp(xpBefore).level) {
      setParty({
        record: record ? { exercise: e.name, prs: bestRecords(all.map((x) => x.prs)), timed: e.timed } : undefined,
        xpGained: xp, xpBefore, xpAfter, streakDays: streak?.days ?? 0, goal: !!goal,
      })
      shown = true
    } else if (goal) {
      // Bei einem Rekord steht das Ziel mit im Rekord-Bild, zwei Feiern hintereinander wären zu viel
      setGoalHit(goal)
      shown = true
    }
    return shown
  }

  // Übung vorzeitig gewechselt, weggelassen oder ersetzt: dann wird jetzt gefeiert
  useEffect(() => {
    const group = pending.get(wid)
    if (!group || !stock || group.exerciseId === exId) return
    if (group.sets.every((p) => sets.some((x) => x.id === p.setId))) celebrate(haul.hits)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exId, sets, stock])

  const removeSet = (id: number) => {
    const group = pending.get(wid)
    if (group) group.sets = group.sets.filter((p) => p.setId !== id)
    void deleteSet(id)
  }

  const onFinish = async () => {
    setConfirmEnd(false)
    // Steht noch eine Feier aus, kommt die zuerst
    if (block || party || goalHit || celebrate(haul.hits)) return setLeaving(true)
    await finish()
  }

  const finish = async () => {
    if (sets.length === 0) {
      await discardWorkout(wid)
      nav('/', { replace: true })
      return
    }
    const xp = await finishWorkout(wid)
    nav(`/workout/fertig/${wid}`, { replace: true, state: xp })
  }

  useEffect(() => {
    if (leaving && !block && !party && !goalHit) void finish()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, block, party, goalHit])

  const elapsed = (now - workout.startedAt) / 1000
  const doneSets = (id: string) => sets.filter((x) => x.exerciseId === id && !x.warmup).length
  const isOpen = (id: string) => doneSets(id) < setGoalOf(workout, id)
  const goal = exId ? setGoalOf(workout, exId) : 0
  const doneHere = exId ? doneSets(exId) : 0
  const next = nextOpen(workout.exerciseIds, i, isOpen)
  const nextId = next >= 0 ? workout.exerciseIds[next] : null
  /** Alle geplanten Sätze geschafft: statt der Eingabe kommt der Weg zur nächsten Übung. */
  const finished = !!ex && doneHere >= goal && extraFor !== ex.id && !warmup

  const lifts = working.filter((x) => !isEndurance(x)).length
  const cardioMinutes = Math.round(working.reduce((a, x) => a + (isEndurance(x) ? x.durationSec ?? 0 : 0), 0) / 60)
  const doneText = [
    ...(lifts ? [`${lifts} ${lifts === 1 ? 'Arbeitssatz' : 'Arbeitssätze'}`, `${formatVolume(totalVolume, s.weightUnit)} Volumen`] : []),
    ...(cardioMinutes ? [`${cardioMinutes} min Cardio`] : []),
  ]
  const goNext = () => {
    setLater(null)
    setExtraFor(null)
    if (next >= 0) setIdx(next)
    else setConfirmEnd(true)
  }
  const doLater = () => {
    if (!ex || !nextId) return
    const order = postpone(workout.exerciseIds, i, isOpen)
    buzz(s.haptics, 15)
    setLater(ex.name)
    setMenu(false)
    void reorderWorkout(wid, order).then(() => setIdx(order.indexOf(nextId)))
  }
  const oneRm =
    !isRun && !ex?.bodyKg && weightKg > 0 ? formatWeight(Math.round(epley1RM(weightKg, reps)), s.weightUnit) : undefined
  const nextSetNo = doneHere + 1
  const warmSteps = ex && workTarget ? warmStepsFor(ex, workTarget.weightKg) : []
  const warmDone = exSets.filter((x) => x.warmup).length
  const startWarmup = () => {
    const step = warmSteps[warmDone]
    setWarmup(true)
    if (step) {
      setWeightKg(step.weightKg)
      setReps(step.reps)
    }
  }
  const skipWarmup = () => {
    if (exId) noWarm.current.add(exId)
    setWarmup(false)
    if (workTarget) {
      setWeightKg(workTarget.weightKg)
      setReps(workTarget.reps)
    }
  }

  const noWork = exSets.every((x) => x.warmup)
  const adjustText = adjust === 'ask'
    ? 'Tippe unten an, wie viele noch gegangen wären, dann passt sich der nächste Satz an.'
    : adjust && ex ? ADJUST_NOTE[adjust.kind].replace(/^./, (x) => x.toUpperCase()) : null

  /** Kurzer Hinweis beim Satz, der gerade dran ist */
  const nowNote = isRun || warmup ? null : !noWork ? adjustText : hint
  /** Höchstens vier Zeilen: ein geschaffter Satz, der aktuelle und was danach kommt */
  const rowCount = Math.max(goal, doneHere + (finished ? 0 : 1))
  const firstRow = Math.max(0, Math.min(doneHere - 1, rowCount - 4))
  const doneRows = exSets.filter((x) => !x.warmup)
  const figure = bodyMap(exId ? [exId] : [])
  /** Das Ziel steht in der Zeile, bis der erste Arbeitssatz gemacht ist */
  const showGoal = !!target && target.id === exId && noWork && !warmup && !isRun

  const mined = saleLines(haul.ores, stock?.mult ?? 1, stock?.furnace).reverse()
  const minedValue = mined.reduce((a, l) => a + l.value, 0)
  const topOre = mined[0]

  return (
    <div className="app wk">
      <header>
        <div className="wk-top num">
          <button type="button" className="wk-where" onClick={() => setPanel('list')} aria-label="Alle Übungen ansehen">
            {count > 0 ? `Übung ${i + 1} von ${count}` : workout.session}, seit <span aria-label="Trainingsdauer">{formatClock(elapsed)}</span>
          </button>
          <button type="button" className="wk-status" aria-label="Level, Boss und Ausbeute ansehen" onClick={() => setPanel('status')}>
            {topOre ? (
              <motion.span key={mined.length + haul.bySet.size} className="wk-ore" initial={{ scale: 1.35 }} animate={{ scale: 1 }}>
                <OreIcon id={topOre.ore.id} size={26} glow={false} /><b>{formatMoney(minedValue)}</b>
              </motion.span>
            ) : <span className="muted">Stand</span>}
            <AnimatePresence>
              {hit && (
                <motion.span
                  key={hit.id}
                  className="boss-hit"
                  aria-hidden="true"
                  initial={{ opacity: 0, y: 4, scale: 0.8 }}
                  animate={{ opacity: [0, 1, 1, 0], y: 26, scale: 1 }}
                  transition={{ duration: 1.1 }}
                >
                  −{hit.text}
                </motion.span>
              )}
            </AnimatePresence>
          </button>
          {ex && <button type="button" className="wk-menu" aria-label="Menü: tauschen, hinzufügen, beenden" onClick={() => setMenu(true)}>⋯</button>}
        </div>
        <div className="wk-name">
          <h1 lang="de" className={(ex?.name.length ?? 0) > 20 ? 'long' : ''}>{ex ? ex.name : 'Noch keine Übung'}</h1>
          {ex && (hiddenInPicture(figure) ? <BodyFigure map={figure} /> : <BodyPicture map={figure} figure={s.figure} width={300} />)}
        </div>
        {stock && <BlockStrip tier={stock.mine.depth} hits={hitBlock(stock.mine.blockHits ?? 0, haul.hits).hits} paused={mineFactor(workout) === 0 && !isRun} pick={materialIndex(stock.mine.ups.pick ?? 1)} strike={strike} warden={isWarden((stock.mine.blocks ?? 0) + hitBlock(stock.mine.blockHits ?? 0, haul.hits).broken)} />}
      </header>

      {workout.comebackMult && workout.comebackMult > 1 && sets.length === 0 && (
        <div className="preview">Schön, dass du wieder da bist! Heute gibt es einen Bonus auf alle XP. Steig ruhig leichter ein.</div>
      )}

      {!ex ? (
        <div className="card">
          <p style={{ marginTop: 0 }}>Füge deine erste Übung hinzu, um loszulegen.</p>
          <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => setPicker(true)}>Übung hinzufügen</button>
        </div>
      ) : (
        <>
          <button type="button" className="wk-rows" onClick={() => setPanel('sets')} aria-label={`${doneHere} von ${goal} Sätzen geschafft. Sätze ansehen`}>
            {Array.from({ length: Math.min(4, rowCount) }, (_, n) => firstRow + n).map((k) => {
              const x = doneRows[k]
              const now = k === doneHere && !finished
              return (
                <span key={k} className={`wk-row ${x ? 'ok' : now && !warmup ? 'on' : ''}`}>
                  <b>{k + 1}</b>
                  <span>
                    {x ? <>{chipText(x)}{x.goal && <span className="goal-tag"><TargetIcon size={14} /> Ziel</span>}</> : now && showGoal && ex ? <span className="goal-now"><TargetIcon size={18} /> Ziel {setText(target, ex.id)}</span> : now && !warmup ? 'Jetzt dran' : now && workTarget && !isRun ? `Danach ${setText(workTarget, ex.id)}` : 'Geplant'}
                    {now && nowNote && <small className="pull">{nowNote}</small>}
                  </span>
                  {x && <motion.span className="wk-tick" initial={k === doneHere - 1 ? { scale: 0 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 18 }}>✓</motion.span>}
                  {now && showGoal && stock && mineFactor(workout) > 0 && <span className="goal-ore num"><OreIcon id={ORES[stock.mine.depth].id} size={24} glow={false} />+{Math.round(MINE.goalBonus * 100)} %</span>}
                </span>
              )
            })}
          </button>
          {later && <div className="preview wk-later" role="status">{later} kommt nach dieser Übung noch mal dran.</div>}

          {finished ? (
            <>
              <div className="card wk-done" role="status">
                <span className="wk-check" aria-hidden="true">✓</span>
                <strong>{nextId ? 'Übung geschafft' : 'Alles geschafft'}</strong>
                <span className="muted">{minutesOnly ? `${Math.round(exSets.reduce((a, x) => a + (x.durationSec ?? 0), 0) / 60)} min` : doneHere} {minutesOnly ? '' : isRun ? (doneHere === 1 ? 'Lauf' : 'Läufe') : doneHere === 1 ? 'Satz' : 'Sätze'}{nextId ? '' : ' in dieser Übung, dein Plan für heute ist fertig'}</span>
              </div>
              {nextId && (
                <div className="card wk-next">
                  <span className="eyebrow">Als Nächstes</span>
                  <strong>{getExercise(nextId).name}</strong>
                  <span className="muted">{goalText(nextId)}</span>
                </div>
              )}
              {rest && nextId && (
                <RestCard rest={rest} haptics={s.haptics} sound={s.sound} onSkip={() => setRest(null)} onAdd={() => setRest({ ...rest, endsAt: rest.endsAt + 15000, total: rest.total + 15 })} />
              )}
            </>
          ) : (
            <>
              {warmup && !isRun && (
                <div className="wk-warm" role="status">
                  <span><strong>{warmDone < warmSteps.length ? `Aufwärmen ${warmDone + 1} von ${warmSteps.length}` : 'Aufwärmen'}</strong><small>Zählt nicht als Satz</small></span>
                  <button type="button" className="btn-ghost small" onClick={skipWarmup}>Überspringen</button>
                </div>
              )}
              {stall && noWork && !warmup && (
                <div className="wk-warm" role="status">
                  <span>{stall.sessions} Einheiten ohne neue Bestleistung</span>
                  <button type="button" className="btn-ghost small" onClick={() => setPanel('sets')}>Tipps</button>
                </div>
              )}
              <div className="dial">
                <div className="dial-cols">
                  {isRun ? (
                    <>
                      {!minutesOnly && (
                        <BigStepper label={s.distanceUnit === 'km' ? 'Kilometer' : 'Meilen'} value={fmt(kmToDisplay(distanceKm, s.distanceUnit))} haptics={s.haptics} onMinus={() => changeDistance(-1)} onPlus={() => changeDistance(1)} />
                      )}
                      <BigStepper label="Zeit" value={formatClock(durationSec)} haptics={s.haptics} onMinus={() => setDurationSec(Math.max(60, durationSec - 60))} onPlus={() => setDurationSec(durationSec + 60)} />
                    </>
                  ) : (
                    <>
                      {(ex.stepKg > 0 || weightKg > 0) && (
                        <BigStepper
                          label={`${ex.bodyKg ? 'Extra-' : ''}${s.weightUnit === 'kg' ? 'Kilo' : 'Pfund'}`}
                          value={fmt(toDisplayWeight(weightKg, s.weightUnit))}
                          haptics={s.haptics}
                          onMinus={() => changeWeight(-1)}
                          onPlus={() => changeWeight(1)}
                        />
                      )}
                      <BigStepper
                        label={ex.timed ? 'Sekunden' : 'Wiederholungen'}
                        value={String(reps)}
                        haptics={s.haptics}
                        onMinus={() => setReps(Math.max(repStep, reps - repStep))}
                        onPlus={() => setReps(Math.min(ex.timed ? 600 : 99, reps + repStep))}
                      />
                    </>
                  )}
                </div>
                {!isRun && <PlateRow exerciseId={ex.id} total={toDisplayWeight(weightKg, s.weightUnit)} settings={s} />}
                {isRun && (
                  <MinutesSlider label="Zeit schieben" big={false} min={5} value={Math.round(durationSec / 60)} onChange={(m) => setDurationSec(m * 60)} />
                )}
                {isRun && !minutesOnly && <div className="dial-foot muted">Pace: <strong style={{ color: 'var(--text)' }}>{formatPace(paceSecPerKm(durationSec, distanceKm), s.distanceUnit)}</strong></div>}
                {!isRun && !warmup && <EffortPicker value={rir} onChange={setRir} />}
              </div>
              {rest ? (
                <RestCard rest={rest} haptics={s.haptics} sound={s.sound} onSkip={() => setRest(null)} onAdd={() => setRest({ ...rest, endsAt: rest.endsAt + 15000, total: rest.total + 15 })} />
              ) : (
                !isRun && ghost && !warmup && !lightNow && <GhostChip ghost={ghost} weightKg={weightKg} reps={reps} s={s} timed={!!ex.timed} />
              )}
            </>
          )}
        </>
      )}

      <div className="footer-actions">
        {ex && (
          <motion.button
            key={flash}
            className="btn-primary"
            whileTap={{ scale: 0.97 }}
            animate={flash ? { scale: [1, 1.03, 1] } : undefined}
            transition={{ duration: 0.25 }}
            onClick={() => {
              if (!finished) return void onLog()
              // Ein Doppeltipp beim letzten Satz soll nicht gleich weiterblättern
              if (!busy.current) goNext()
            }}
          >
            {finished
              ? nextId ? `Weiter: ${getExercise(nextId).name}` : 'Workout beenden'
              : warmup && !isRun ? 'Aufwärmsatz fertig'
              : isRun ? `${runWord} speichern`
              : `${doneHere >= goal ? 'Extra-Satz' : `Satz ${nextSetNo}`} fertig`}
          </motion.button>
        )}
        {ex && (
          finished ? <button className="wk-later-btn" onClick={() => setExtraFor(ex.id)}>{isRun ? (minutesOnly ? 'Noch mal Cardio' : 'Noch ein Lauf') : 'Noch ein Satz'}</button>
          : doneHere >= goal ? <button className="wk-later-btn" onClick={() => { setWarmup(false); setExtraFor(null) }}>Doch kein Extra-Satz</button>
          : nextId ? <button className="wk-later-btn" onClick={doLater}>Gerät besetzt? Später machen</button>
          : null
        )}
      </div>

      <AnimatePresence>
        {fly && (
          <motion.div
            key={fly.id}
            className="xp-fly"
            aria-hidden="true"
            initial={{ opacity: 0, y: 0, scale: 0.7 }}
            animate={{ opacity: [0, 1, 1, 0], y: [0, -150, -190, -260], scale: [0.5, 1.15, 1, 0.8] }}
            transition={{ duration: 1.25, ease: 'easeInOut', times: [0, 0.2, 0.8, 1] }}
            onAnimationComplete={() => setFly(null)}
          >
            <span className="fly-xp">{fly.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {block && <BlockHit key={block.id} data={block} reduce={s.reduceMotion} sound={s.sound} onDone={() => setBlock(null)} />}

      <AnimatePresence>
        {party && !block && <Celebration data={party} settings={s} onClose={() => setParty(null)} />}
        {goalHit && !block && !party && <GoalHit key={goalHit.id} data={goalHit} settings={s} onClose={() => setGoalHit(null)} />}
      </AnimatePresence>

      <ExercisePicker
        open={picker}
        taken={workout.exerciseIds}
        onClose={() => setPicker(false)}
        onPick={(id) => {
          void addExerciseToWorkout(wid, id).then(() => {
            const at = workout.exerciseIds.indexOf(id)
            setIdx(at >= 0 ? at : workout.exerciseIds.length)
            setRest(null)
          })
          setPicker(false)
        }}
      />

      <Sheet open={menu && !!ex} title={ex?.name ?? ''} onClose={() => setMenu(false)}>
        {ex && !isRun && (
          <Stepper label="Sätze heute" value={goal} step={1} min={1} max={SETPLAN.handMax} format={String} onChange={(n) => void setWorkoutGoal(wid, ex.id, n)} />
        )}
        <button className="btn-ghost" onClick={() => { setMenu(false); setSwap(true) }}>Andere Übung nehmen</button>
        {!isRun && !finished && !warmup && <button className="btn-ghost" onClick={() => { setMenu(false); startWarmup() }}>Aufwärmsatz eintragen</button>}
        {count > 1 && !finished && (
          <button
            className="btn-ghost"
            onClick={() => {
              setMenu(false)
              if (!exId) return
              const to = nextId
              const left = doneHere || exSets.length ? workout.exerciseIds : workout.exerciseIds.filter((x) => x !== exId)
              void dropExercise(wid, exId).then(() => { if (to) setIdx(left.indexOf(to)) })
            }}
          >
            Heute weglassen
          </button>
        )}
        <button className="btn-ghost" onClick={() => { setMenu(false); setPicker(true) }}>Übung hinzufügen</button>
        <button className="btn-ghost" onClick={() => { setMenu(false); setConfirmEnd(true) }}>Workout beenden</button>
        <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => setMenu(false)}>Weitertrainieren</button>
      </Sheet>

      <ExercisePicker
        open={swap}
        similarTo={exId}
        title={`${ex?.name ?? 'Übung'} ersetzen durch`}
        taken={workout.exerciseIds}
        onClose={() => setSwap(false)}
        onPick={(id) => {
          if (exId) void swapExerciseInWorkout(wid, exId, id)
          setSwap(false)
          setRest(null)
        }}
      />

      <Sheet open={panel === 'list'} title={workout.session} onClose={() => setPanel(null)}>
        <div className="wk-list">
          {workout.exerciseIds.map((id, k) => (
            <button key={id} type="button" aria-current={k === i} onClick={() => { setIdx(k); setLater(null); setExtraFor(null); setPanel(null) }}>
              <span>{getExercise(id).name}</span>
              {isOpen(id) ? <span className="muted plan-sets">{goalText(id)}</span> : <span className="wk-tick" aria-label="erledigt">✓</span>}
            </button>
          ))}
        </div>
        <button className="btn-ghost" onClick={() => setPanel(null)}>Schließen</button>
      </Sheet>

      <Sheet open={panel === 'status'} title="Stand" onClose={() => setPanel(null)}>
        {profile && <XpBar xp={profile.xp} />}
        {boss && <BossBar boss={boss} hit={null} />}
        <div className="eyebrow">Heute abgebaut{mined.length ? ` · Wert ${formatMoney(minedValue)}` : ''}</div>
        {mined.length > 0
          ? <div className="ore-row">{mined.map((l) => <span key={l.ore.id} className="ore-chip"><OreIcon id={l.ore.id} size={48} /><b className="num">{formatMoney(l.count, 1)}</b><small>{l.ore.name}</small></span>)}</div>
          : <p className="muted" style={{ margin: 0 }}>Jeder Arbeitssatz bringt Erz, ein Rekord öffnet eine Goldader. Mehrtraining über den Wochenplan bringt keins.</p>}
        <button className="btn-ghost" onClick={() => setPanel(null)}>Schließen</button>
      </Sheet>

      <Sheet open={panel === 'sets' && !!ex} title={ex?.name ?? ''} onClose={() => setPanel(null)}>
        <section aria-label="Sätze dieser Übung">
          <div className="eyebrow">Heute</div>
          {exSets.length === 0 && <div className="muted" style={{ marginTop: 6 }}>Noch kein Satz.</div>}
          {exSets.map((x, k) => (
            <div key={x.id} className="set-row">
              <span className={x.warmup ? 'muted' : 'logged'}>
                {x.warmup ? 'Aufwärmen' : `${isRun ? runWord : 'Satz'} ${exSets.slice(0, k + 1).filter((y) => !y.warmup).length}`} · {setLine(x)}
                {!!x.prs?.length && <span className="pr-tag">PR</span>}
              </span>
              <button type="button" className="del" aria-label="Satz löschen" onClick={() => removeSet(x.id!)}>✕</button>
            </div>
          ))}
        </section>
        {lastTime.length > 0 && (
          <section aria-label="Letztes Mal">
            <div className="eyebrow">Letztes Mal</div>
            {lastTime.map((x, k) => (
              <div key={x.id} className="set-row"><span className="muted">{isRun ? runWord : 'Satz'} {k + 1} · {setLine(x)}</span></div>
            ))}
          </section>
        )}
        {oneRm && <div className="muted">Geschätztes 1RM mit der aktuellen Einstellung: {oneRm}</div>}
        {stall && (
          <div className="preview stall">
            <strong>{stall.sessions} Einheiten ohne neue Bestleistung.</strong> Das ist normal. Probier: eine Minute länger Pause, eine leichte Woche (Deload),
            oder tausche die Übung im Menü ⋯ gegen eine Variante. Guter Schlaf und genug Essen zählen genauso.
          </div>
        )}
        <button className="btn-ghost" onClick={() => setPanel(null)}>Schließen</button>
      </Sheet>

      <Sheet open={confirmEnd} title="Workout beenden?" onClose={() => setConfirmEnd(false)}>
        <p className="muted" style={{ margin: 0 }}>
          {sets.length === 0
            ? 'Du hast noch keinen Satz geloggt. Das Workout wird verworfen.'
            : [...doneText, formatClock(elapsed)].join(' · ')}
        </p>
        {sets.length > 0 && workout.exerciseIds.some(isOpen) && (
          <p style={{ margin: 0 }}>Noch offen: {workout.exerciseIds.filter(isOpen).map((id) => getExercise(id).name).join(', ')}. Das ist in Ordnung, was du geschafft hast, zählt.</p>
        )}
        {mined.length > 0 && <div className="ore-row">{mined.map((l) => <span key={l.ore.id} className="ore-chip"><OreIcon id={l.ore.id} size={48} /><b className="num">{formatMoney(l.count, 1)}</b><small>{l.ore.name}</small></span>)}</div>}
        <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => void onFinish()}>
          {sets.length === 0 ? 'Verwerfen' : 'Workout beenden'}
        </button>
        <button className="btn-ghost" onClick={() => setConfirmEnd(false)}>Weitertrainieren</button>
      </Sheet>
    </div>
  )
}
