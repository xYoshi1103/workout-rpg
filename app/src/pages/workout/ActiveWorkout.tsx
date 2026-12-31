import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CARDIO_MIN_PER_KM } from '../../config/balance'
import { getExercise, type Exercise } from '../../config/exercises'
import { BLOCK, MINE, ORES } from '../../config/mine'
import { MUSCLES, SETPLAN, trainsOf, type MuscleId } from '../../config/muscles'
import { PROGRAM_WARMUP } from '../../config/program'
import { chooseCoach, swapForPlan, useLightWorkouts } from '../../db/coach'
import { useStock } from '../../db/mine'
import { useProfile } from '../../db/settings'
import type { SetRecord, Settings, WorkoutRecord } from '../../db/types'
import {
  addExerciseToWorkout, deleteSet, discardWorkout, dropExercise, finishWorkout, lastSessionSets, logSet, reorderWorkout, setGoalOf, setWorkoutGoal,
  swapExerciseInWorkout, useExerciseHistory, useToday, useWorkoutSets,
} from '../../db/workouts'
import { bodyMap } from '../../game/bodyMap'
import { bestRecords } from '../../game/celebrate'
import { COACH, findStall, isLight } from '../../game/coach'
import { lifts } from '../../game/lifts'
import { addBags, blockReward, blocksWorth, cardioFactor, haulOf, isWarden, materialIndex, mineFactor, saleLines, wardenFalls } from '../../game/mine'
import { formatMoney } from '../../game/money'
import { gained, meetsGoal, trail } from '../../game/nextGoal'
import { pendingHaul, type PendingGroup } from '../../game/pendingHaul'
import { adviseSet, planFor, planText, programOf, slotsOf } from '../../game/program'
import { isOpen as openCardio, minutesOf, nextOpen, postpone } from '../../game/setplan'
import { isEndurance, paceSecPerKm } from '../../game/strength'
import { alreadyWarm, warmupPlan } from '../../game/warmup'
import {
  displayToKm, fmt, formatClock, formatPace, formatWeight, fromDisplayWeight, kmToDisplay, softBreaks, stepInKg, toDisplayWeight, weightStepDisplay,
} from '../../lib/format'
import { buzz } from '../../lib/haptics'
import { setWords } from '../../lib/liftText'
import { useWakeLock } from '../../lib/wakeLock'
import { isArriving, leaveFigure } from '../../ui/glide'
import { Celebration, type CelebrationData } from '../../ui/Celebration'
import { Stepper } from '../../ui/controls'
import { GoalHit, TargetIcon, type GoalHitData } from '../../ui/GoalHit'
import { Icon } from '../../ui/Icon'
import { BlockHit, preloadBlock, type BlockHitData } from '../../ui/mine/Block'
import { OreIcon } from '../../ui/mine/OreIcon'
import { LiftHistory } from '../../ui/LiftHistory'
import { MinutesSlider } from '../../ui/MinutesSlider'
import { PlateRow } from '../../ui/PlateRow'
import { Sheet } from '../../ui/Sheet'
import { Spark } from '../../ui/Spark'
import { BigStepper } from './BigStepper'
import { CoachSheet } from './CoachSheet'
import { ExercisePicker } from './ExercisePicker'
import { RestCard, type RestState } from './RestCard'
import { TrainFigure } from './TrainFigure'

const pending = pendingHaul(typeof localStorage === 'undefined' ? undefined : localStorage)

/** Schutz vor versehentlichem Doppeltipp auf "Satz geschafft" */
const DOUBLE_TAP_MS = 500

/** Wer die Uhr einmal klein macht, will sie beim nächsten Satz nicht wieder groß */
const SMALL_CLOCK = 'rest-small'

const muscleList = (ids: readonly MuscleId[]) => {
  const names = ids.map((id) => MUSCLES.find((m) => m.id === id)!.label)
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}` : names[0]
}
/** „Brust, dazu Trizeps und Schultern“ */
const musclesOf = (e: Exercise) => {
  if (e.type === 'run' || e.group === 'Mobility') return null
  const { main, side = [] } = trainsOf(e)
  return main.length ? muscleList(main) + (side.length ? `, dazu ${muscleList(side)}` : '') : null
}

/** Laufendes Training: eine Übung, ihre Sätze untereinander, der aktuelle ist aufgeklappt. */
export function ActiveWorkout({ workout, settings: s }: { workout: WorkoutRecord; settings: Settings }) {
  const nav = useNavigate()
  const wid = workout.id!
  const sets = useWorkoutSets(wid)
  const stock = useStock(useToday())

  const [idx, setIdx] = useState(0)
  const count = workout.exerciseIds.length
  const i = Math.min(idx, Math.max(0, count - 1))
  const exId = workout.exerciseIds[i]
  const ex = exId ? getExercise(exId) : null
  const isRun = ex?.type === 'run'
  /** Cardio-Gerät: nur Minuten, keine Strecke */
  const minutesOnly = !!ex?.minutesOnly
  const loaded = useExerciseHistory(exId)
  // Beim Wechsel kommt kurz noch der Verlauf der vorigen Übung
  const history = loaded?.length && loaded[0].exerciseId !== exId ? undefined : loaded

  /** Von Hand geänderte Werte. Sie gelten nur für den Satz, für den sie eingestellt wurden. */
  const [dial, setDial] = useState<{ key: string; weightKg: number; reps: number } | null>(null)
  const [cardio, setCardio] = useState<{ id: string; distanceKm: number; durationSec: number } | null>(null)
  const [rest, setRest] = useState<RestState | null>(null)
  const [bigClock, setBigClock] = useState(false)
  const showClock = (big: boolean) => {
    setBigClock(big)
    if (big) localStorage.removeItem(SMALL_CLOCK)
    else localStorage.setItem(SMALL_CLOCK, '1')
  }
  useWakeLock()
  /** Von „Heute“ gekommen: der Inhalt steigt auf, während die Figur nach oben gleitet */
  const [enter] = useState(() => !s.reduceMotion && isArriving())
  /** Übung, bei der über das Ziel hinaus noch ein Satz gemacht wird */
  const [extraFor, setExtraFor] = useState<string | null>(null)
  const [panel, setPanel] = useState<'menu' | 'sets' | 'list' | 'swap' | 'add' | 'end' | 'past' | 'coach' | 'coach-swap' | null>(null)
  const [block, setBlock] = useState<BlockHitData | null>(null)
  const [party, setParty] = useState<CelebrationData | null>(null)
  const [goalHit, setGoalHit] = useState<GoalHitData | null>(null)
  /** Training wird beendet, sobald die letzte Feier vorbei ist */
  const [leaving, setLeaving] = useState(false)
  const busy = useRef(false)

  const haul = haulOf(workout, sets, stock?.oreMult ?? 1, stock?.mine.depth ?? 0, stock?.furnace)
  const openGroup = () => pending.get(wid, workout.startedAt)

  const exSets = sets.filter((x) => x.exerciseId === exId)
  const doneRows = exSets.filter((x) => !x.warmup)
  const doneSets = (id: string) => sets.filter((x) => x.exerciseId === id && !x.warmup).length
  const isOpen = (id: string) => doneSets(id) < setGoalOf(workout, id)
  const goal = exId ? setGoalOf(workout, exId) : 0
  const doneHere = doneRows.length
  const next = nextOpen(workout.exerciseIds, i, isOpen)
  const nextId = next >= 0 ? workout.exerciseIds[next] : null
  const finished = !!ex && doneHere >= goal && extraFor !== ex.id
  const lastTime = history ? lastSessionSets(history, wid) : []
  /** Verlauf ohne das laufende Training: der Vergleich, den es zu schlagen gilt */
  const past = history ? lifts(history.filter((x) => x.workoutId !== wid))[0] : undefined
  const step = ex ? stepInKg(ex.stepKg, s.weightUnit) : 0

  const profile = useProfile()
  const light = useLightWorkouts()
  const coach = exId ? profile?.coach?.[exId] : undefined
  /** Neuaufbau gewählt und seitdem noch nicht trainiert */
  const easing = coach?.kind === 'less' && !!lastTime.length && lastTime[0].loggedAt < coach.at
  const restOf = (e: Exercise, k: number) => planFor(workout, e, k, s).rest + (profile?.coach?.[e.id]?.kind === 'rest' ? COACH.extraRest : 0)

  /** Vorgabe und Vorschlag für Satz `k` der gezeigten Übung */
  const adviceFor = (e: Exercise, k: number, ease = easing) => {
    const plan = { ...planFor(workout, e, k, s), rest: restOf(e, k) }
    const b = Math.min(k, doneHere) - 1
    return { plan, last: lastTime[k], ...adviseSet(plan, { last: lastTime[k], before: doneRows[b], beforePlan: b >= 0 ? planFor(workout, e, b, s) : undefined, startKg: e.startKg, stepKg: step, bodyKg: e.bodyKg, ease }) }
  }
  // Nur vor dem ersten Satz und nie in einer leichten Woche
  const stall = ex && exId && history && profile && light && !exSets.length && !isLight(workout)
    ? findStall(exId, history.filter((x) => x.workoutId !== wid), { since: coach?.at, light, now: Date.now() }) : null
  const now = ex && !isRun && history && profile ? adviceFor(ex, doneHere) : null
  const key = `${exId}:${doneHere}`
  const value = dial?.key === key ? dial : { key, weightKg: now?.weightKg ?? 0, reps: now?.reps ?? 0 }
  const run = (() => {
    if (cardio && cardio.id === exId) return cardio
    const latest = doneRows[doneHere - 1] ?? lastTime[lastTime.length - 1]
    const min = exId ? workout.cardioMin?.[exId] : undefined
    // „offen“ gibt keine Zeit vor
    const planned = min && min < SETPLAN.cardioOpen ? min * 60 : undefined
    const pace = latest?.distanceKm && latest.durationSec ? latest.durationSec / latest.distanceKm : CARDIO_MIN_PER_KM * 60
    return {
      id: exId ?? '',
      durationSec: planned ?? latest?.durationSec ?? (minutesOnly ? SETPLAN.cardioDefault : SETPLAN.runDefault) * 60,
      distanceKm: planned ? Math.max(0.5, Math.round((planned * 2) / pace) / 2) : latest?.distanceKm ?? 5,
    }
  })()

  // Beim Zurückkommen: zur ersten offenen Übung und eine noch laufende Pause weiterzählen
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current || !sets.length) return
    opened.current = true
    const k = workout.exerciseIds.findIndex(isOpen)
    if (k > 0) setIdx(k)
    const last = sets[sets.length - 1]
    if (isEndurance(last) || rest) return
    const sec = restOf(getExercise(last.exerciseId), doneSets(last.exerciseId) - 1)
    if (last.loggedAt + sec * 1000 > Date.now()) setRest({ endsAt: last.loggedAt + sec * 1000, total: sec })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sets])

  const tier = stock?.mine.depth
  const pick = materialIndex(stock?.mine.ups.pick ?? 1)
  const warden = isWarden(stock?.mine.blocks ?? 0)
  useEffect(() => {
    if (tier !== undefined) preloadBlock(tier, warden, pick)
  }, [tier, warden, pick])

  /* ---------- Texte ---------- */

  const setText = (x: Pick<SetRecord, 'weightKg' | 'reps'>, id: string) => {
    const e = getExercise(id)
    const amount = e.timed ? `${x.reps} s` : `${x.reps}`
    if (x.weightKg === 0 && (e.stepKg === 0 || e.bodyKg)) return e.timed ? amount : `${amount} Wdh.`
    return `${e.bodyKg ? '+' : ''}${formatWeight(x.weightKg, s.weightUnit)} × ${amount}`
  }
  const setLine = (x: SetRecord) => {
    if (!x.distanceKm && x.durationSec) return `${formatClock(x.durationSec)} min`
    if (x.distanceKm) return `${fmt(kmToDisplay(x.distanceKm, s.distanceUnit))} ${s.distanceUnit}, ${formatClock(x.durationSec ?? 0)}, ${formatPace(paceSecPerKm(x.durationSec ?? 0, x.distanceKm), s.distanceUnit)}`
    return setText(x, x.exerciseId)
  }
  const goalText = (id: string) => {
    const item = { id, min: workout.cardioMin?.[id] }
    if (getExercise(id).type === 'run') return openCardio(item) ? 'Zeit offen' : `${minutesOf(item)} min`
    const n = setGoalOf(workout, id), left = n - doneSets(id)
    return left < n ? `Noch ${left} von ${n} Sätzen` : `${n} ${n === 1 ? 'Satz' : 'Sätze'}`
  }
  const hint = finished ? 'Alle Sätze geschafft. Stark!'
    : !now ? null
    : doneHere === 0 && easing && now.kind === 'less-weight' ? 'Neuaufbau: heute etwas leichter, dafür sauber und mit mehr Wiederholungen.'
    : doneHere === 0 && coach?.kind === 'rest' ? 'Hier pausierst du jetzt eine Minute länger.'
    : now.plan.kind === 'time' ? 'Ruhig atmen und die Spannung halten.'
    : now.plan.kind === 'free' ? 'So viele, wie sauber gehen.'
    : doneHere === 0 ? 'Erster Satz: Hör auf, bevor nichts mehr geht.'
    : 'Ab jetzt bis an deine Grenze. Schnell hoch, langsam runter.'
  const title = workout.program ? `${workout.session}, Woche ${slotsOf(programOf(workout.program.id))[workout.program.slot].week}` : workout.session

  /** Aufwärmen steht nur vor dem ersten Satz da und wird nicht mitgezählt */
  const trained = sets.filter((x) => !x.warmup).map((x) => x.exerciseId)
  const warmSteps = ex && now && doneHere === 0 && ex.type === 'compound' && !ex.bodyKg && !ex.timed && !alreadyWarm(ex.id, trained) ? warmupPlan(value.weightKg, ex.stepKg) : []

  /* ---------- Speichern und Feiern ---------- */

  const changeWeight = (dir: 1 | -1) => {
    if (!ex) return
    const shown = toDisplayWeight(value.weightKg, s.weightUnit)
    setDial({ ...value, weightKg: fromDisplayWeight(Math.max(0, shown + dir * weightStepDisplay(ex.stepKg, s.weightUnit)), s.weightUnit) })
  }
  const repStep = ex?.timed ? 5 : 1
  const changeReps = (dir: 1 | -1) => setDial({ ...value, reps: Math.min(ex?.timed ? 600 : 99, Math.max(repStep, value.reps + dir * repStep)) })
  const changeDistance = (dir: 1 | -1) => {
    const by = s.distanceUnit === 'km' ? 0.5 : 0.25
    setCardio({ ...run, distanceKm: displayToKm(Math.max(0.25, Math.round((kmToDisplay(run.distanceKm, s.distanceUnit) + dir * by) * 100) / 100), s.distanceUnit) })
  }

  const onLog = async () => {
    if (!ex || busy.current || (!isRun && !now)) return
    busy.current = true
    setTimeout(() => (busy.current = false), DOUBLE_TAP_MS)
    buzz(s.haptics, 25)
    const lastOfAll = !nextId && doneHere + 1 >= goal
    // Sofort los mit der Pause, ohne auf die Datenbank zu warten
    if (now) {
      setRest(lastOfAll ? null : { endsAt: Date.now() + now.plan.rest * 1000, total: now.plan.rest })
      setBigClock(doneHere + 1 < goal && !localStorage.getItem(SMALL_CLOCK))
    }
    setExtraFor(null)
    // Besser als letztes Mal: zählt je Übung und Training einmal
    const reached = !!now?.last && (now.kind === 'more-weight' || now.kind === 'more-reps') && !exSets.some((x) => x.goal) && meetsGoal(value, now)
    const entry = {
      workoutId: wid, exerciseId: ex.id, warmup: false,
      ...(isRun ? { weightKg: 0, reps: 0, durationSec: run.durationSec, ...(!minutesOnly && { distanceKm: run.distanceKm }) } : { weightKg: value.weightKg, reps: value.reps, ...(reached && { goal: true as const }) }),
    }
    const before = openGroup()
    const group: PendingGroup = before?.exerciseId === ex.id ? before : { workoutId: wid, exerciseId: ex.id, since: Date.now(), sets: [] }
    if (group !== before) pending.set(group)
    const r = await logSet(entry)
    // Derselbe feste Zufall wie bei der Abrechnung: was hier gezeigt wird, liegt nachher auch im Lager
    const logged: SetRecord = { ...entry, id: r.setId, loggedAt: r.loggedAt, prs: r.prs.map((p) => p.type) }
    const grown = haulOf(workout, [...sets, logged], stock?.oreMult ?? 1, stock?.mine.depth ?? 0, stock?.furnace)
    const found = grown.bySet.get(r.setId)
    group.sets.push({ setId: r.setId, hits: grown.hits - haul.hits, ores: found?.ores ?? {}, vein: !!found?.vein, prs: r.prs, bigMoment: r.bigMoment, ...(reached && { goal: goalData(ex, logged) }) })
    pending.set(group)
    // Gefeiert wird erst, wenn die Übung geschafft ist
    if (doneHere + 1 >= goal) {
      celebrate(grown.hits)
      // Erst jetzt, sonst blitzt die Uhr kurz vor der Feier auf
      if (now && !lastOfAll) setBigClock(!localStorage.getItem(SMALL_CLOCK))
    }
  }

  const goalData = (e: Exercise, set: SetRecord): GoalHitData => {
    const past = trail(history ?? [], wid, 2)
    const more = gained(set, past[past.length - 1])
    const day = (at: number) => new Date(at).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })
    const short = (x: SetRecord) => (x.weightKg > 0 ? `${fmt(toDisplayWeight(x.weightKg, s.weightUnit))} × ${x.reps}` : e.timed ? `${x.reps} s` : `${x.reps}`)
    return {
      id: set.id!, exercise: e.name, value: setText(set, e.id), bonus: MINE.goalBonus,
      note: !more ? 'besser als letztes Mal'
        : 'weightKg' in more ? `${formatWeight(more.weightKg, s.weightUnit)} mehr als letztes Mal`
        : `${more.reps} ${e.timed ? (more.reps === 1 ? 'Sekunde' : 'Sekunden') : more.reps === 1 ? 'Wiederholung' : 'Wiederholungen'} mehr als letztes Mal`,
      steps: [...past.map((x) => ({ text: short(x), day: day(x.loggedAt) })), { text: short(set), day: 'Heute' }],
      ore: mineFactor(workout) > 0 && stock ? ORES[stock.mine.depth].id : undefined,
    }
  }

  /** Alles Gesammelte auf einmal: erst die Hiebe auf den Block, danach Rekord oder Ziel. */
  const celebrate = (workoutHits: number) => {
    const group = openGroup()
    if (!group) return false
    pending.clear()
    const e = getExercise(group.exerciseId)
    const all = group.sets
    if (!all.length) return false
    const added = all.reduce((a, x) => a + x.hits, 0)
    const ores = addBags(...all.map((x) => x.ores))
    let shown = false
    if (stock && (added > 0 || Object.keys(ores).length > 0)) {
      const to = (stock.mine.blockHits ?? 0) + workoutHits
      const from = Math.max(0, to - added)
      const broken = Math.floor(to / BLOCK.hits) - Math.floor(from / BLOCK.hits)
      const base = (stock.mine.blocks ?? 0) + Math.floor(from / BLOCK.hits)
      const fell = wardenFalls(base, broken)
      const bonus = blockReward(blocksWorth(base, broken), cardioFactor(workout), stock.oreMult, stock.mine.depth)
      setBlock({
        id: all[all.length - 1].setId, tier: stock.mine.depth, pick,
        before: from % BLOCK.hits, after: broken > 0 ? BLOCK.hits : to % BLOCK.hits, broke: broken > 0, warden: isWarden(base) || fell,
        swings: Math.min(5, all.filter((x) => x.hits > 0).length),
        title: all.some((x) => x.vein) ? 'Goldader!' : undefined,
        loot: saleLines(addBags(ores, bonus), stock.mult, stock.furnace).reverse().map((l) => ({ id: l.ore.id, name: l.ore.name, count: l.count })),
        lines: fell ? ['Mit fünffacher Ladung vom Wächter'] : broken > 0 ? ['Mit Extra-Ladung vom Block'] : [],
      })
      shown = true
    }
    const found = all.find((x) => x.goal)?.goal
    if (all.some((x) => x.bigMoment)) setParty({ exercise: e.name, prs: bestRecords(all.map((x) => x.prs)), timed: e.timed, goal: !!found })
    // Bei einem Rekord steht das Ziel mit im Rekord-Bild, zwei Feiern hintereinander wären zu viel
    else if (found) setGoalHit(found)
    else return shown
    return true
  }

  // Übung vorzeitig gewechselt, weggelassen oder ersetzt: dann wird jetzt gefeiert
  useEffect(() => {
    const group = openGroup()
    if (!group || !stock || group.exerciseId === exId) return
    if (group.sets.every((p) => sets.some((x) => x.id === p.setId))) celebrate(haul.hits)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exId, sets, stock])

  const removeSet = (id: number) => {
    const group = openGroup()
    if (group) pending.set({ ...group, sets: group.sets.filter((p) => p.setId !== id) })
    void deleteSet(id)
  }

  const finish = async () => {
    if (!sets.length) {
      await discardWorkout(wid)
      return nav('/', { replace: true })
    }
    await finishWorkout(wid)
    nav(`/workout/fertig/${wid}`, { replace: true })
  }
  const onFinish = () => {
    setPanel(null)
    // Steht noch eine Feier aus, kommt die zuerst
    if (block || party || goalHit || celebrate(haul.hits)) setLeaving(true)
    else void finish()
  }
  useEffect(() => {
    if (leaving && !block && !party && !goalHit) void finish()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, block, party, goalHit])

  /* ---------- Wechseln ---------- */

  const show = (k: number) => {
    setIdx(k)
    setExtraFor(null)
    setPanel(null)
    window.scrollTo(0, 0)
  }
  const doLater = () => {
    if (!nextId) return
    const order = postpone(workout.exerciseIds, i, isOpen)
    buzz(s.haptics, 15)
    void reorderWorkout(wid, order).then(() => show(order.indexOf(nextId)))
  }
  const drop = () => {
    if (!exId) return
    const left = exSets.length ? workout.exerciseIds : workout.exerciseIds.filter((x) => x !== exId)
    void dropExercise(wid, exId).then(() => show(nextId ? left.indexOf(nextId) : 0))
  }

  const rows = ex && !isRun ? Math.max(goal, doneHere + (finished ? 0 : 1)) : 0
  const hasWeight = !!ex && (ex.stepKg > 0 || value.weightKg > 0)
  const unit = ex?.timed ? 's' : 'Wdh.'
  const mined = saleLines(haul.ores, stock?.mult ?? 1, stock?.furnace).reverse()
  const openIds = workout.exerciseIds.filter(isOpen)

  return (
    <div className={`app tr ${enter ? 'enter' : ''}`}>
      <header className="tr-top">
        <button type="button" className="icon-plain" aria-label="Zurück, das Training läuft weiter" onClick={() => { leaveFigure(document.querySelector('.tr-fig')); nav('/') }}><Icon name="back" /></button>
        <span className="muted num">{title}</span>
        <button type="button" className="sec" onClick={() => setPanel('end')}>Beenden</button>
        {ex && <button type="button" className="icon-plain" aria-label="Menü: tauschen, später machen, Sätze ändern" onClick={() => setPanel('menu')}><Icon name="more" /></button>}
      </header>
      {count > 0 && (
        <div className="tr-steps" role="img" aria-label={`Übung ${i + 1} von ${count}`}>
          {workout.exerciseIds.map((id, k) => <i key={id} className={k === i ? 'now' : isOpen(id) ? '' : 'done'} />)}
        </div>
      )}

      {!ex ? (
        <div className="tr-empty">
          <h1>Womit fängst du an?</h1>
          <button className="btn-primary" onClick={() => setPanel('add')}>Übung auswählen</button>
        </div>
      ) : (
        <>
          <div className="tr-name">
            <div>
              <h1 lang="de" className={ex.name.length > 22 ? 'long' : ''}>{softBreaks(ex.name)}</h1>
              {musclesOf(ex) && <p>{musclesOf(ex)}</p>}
            </div>
            <TrainFigure day={bodyMap(workout.exerciseIds, (id) => setGoalOf(workout, id))} map={bodyMap([ex.id])} figure={s.figure} reduce={s.reduceMotion} />
          </div>
          {hint && <p className="tr-hint">{hint}</p>}

          {stall && (
            <button type="button" className="coach-card" onClick={() => setPanel('coach')}>
              <span><strong>Geht es hier nicht weiter?</strong><small>Seit {stall.sessions} Trainings kein besserer Satz. Das kannst du probieren.</small></span><Icon name="next" />
            </button>
          )}

          {(sets.length === 0 || warmSteps.length > 0) && !isRun && (
            <div className="tr-warm">
              <strong>Aufwärmen</strong>
              {sets.length === 0 && workout.program && <span>{PROGRAM_WARMUP}</span>}
              {warmSteps.length > 0 && <span className="num">{warmSteps.map((x) => `${fmt(toDisplayWeight(x.weightKg, s.weightUnit))} ${s.weightUnit} × ${x.reps}`).join(', dann ')}</span>}
              {sets.length === 0 && !workout.program && !warmSteps.length && <span>5 Minuten locker bewegen</span>}
            </div>
          )}

          {isRun ? (
            <>
              {doneRows.map((x, k) => (
                <button type="button" key={x.id} className="tr-set done" onClick={() => setPanel('sets')} aria-label={`Eintrag ${k + 1}: ${setLine(x)}. Ändern`}>
                  <b>{k + 1}</b><span className="tr-goal num">{setLine(x)}</span><span className="tr-tick"><Icon name="check" /></span>
                </button>
              ))}
              {!finished && (
                <div className="dial">
                  <div className="dial-cols">
                    {!minutesOnly && <BigStepper label={s.distanceUnit === 'km' ? 'Kilometer' : 'Meilen'} value={fmt(kmToDisplay(run.distanceKm, s.distanceUnit))} haptics={s.haptics} onMinus={() => changeDistance(-1)} onPlus={() => changeDistance(1)} />}
                    <BigStepper label="Zeit" value={formatClock(run.durationSec)} haptics={s.haptics} onMinus={() => setCardio({ ...run, durationSec: Math.max(60, run.durationSec - 60) })} onPlus={() => setCardio({ ...run, durationSec: run.durationSec + 60 })} />
                  </div>
                  <MinutesSlider label="Zeit schieben" big={false} min={5} value={Math.round(run.durationSec / 60)} onChange={(m) => setCardio({ ...run, durationSec: m * 60 })} />
                </div>
              )}
            </>
          ) : history && (
            <div className="tr-sets">
              {Array.from({ length: rows }, (_, k) => {
                const x = doneRows[k]
                const a = adviceFor(ex, k)
                const active = k === doneHere && !finished
                const note = a.last ? `zuletzt ${setText(a.last, ex.id)}` : null
                if (x) {
                  return (
                    <button type="button" key={k} className="tr-set done" onClick={() => setPanel('sets')} aria-label={`Satz ${k + 1} geschafft: ${setText(x, ex.id)}. Ändern`}>
                      <b>{k + 1}</b>
                      <span className="tr-goal num">{planText(a.plan)}<small>{x.goal ? <span className="tr-better"><TargetIcon size={13} /> besser als zuletzt</span> : note}</small></span>
                      {hasWeight && <span className="tr-val num">{fmt(toDisplayWeight(x.weightKg, s.weightUnit))}<small>{s.weightUnit}</small></span>}
                      <span className="tr-val num">{x.reps}<small>{unit}</small></span>
                      <motion.span className="tr-tick" initial={k === doneHere - 1 && !s.reduceMotion ? { scale: 0.4 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 18 }}><Icon name="check" /></motion.span>
                    </button>
                  )
                }
                if (!active) {
                  return (
                    <div key={k} className="tr-set">
                      <b>{k + 1}</b>
                      <span className="tr-goal num">{planText(a.plan)}<small>{note}</small></span>
                    </div>
                  )
                }
                return (
                  <section key={k} className="tr-now" aria-label={`Satz ${k + 1}, jetzt dran`}>
                    <div className="tr-now-head">
                      <b>{k + 1}</b>
                      <span className="tr-goal num">{planText(a.plan)}{!a.plan.kind || a.plan.kind === 'max' ? ' Wdh.' : ''}<small>{[note, a.last && a.kind === 'more-weight' ? 'heute mehr Gewicht' : a.kind === 'less-weight' ? 'heute etwas leichter' : a.kind === 'lighter-now' ? 'leichter, der letzte Satz war zu schwer' : null].filter(Boolean).join(', ') || (k === 0 ? 'Zum ersten Mal: such dir ein passendes Gewicht' : '')}</small></span>
                    </div>
                    <div className="dial-cols">
                      {hasWeight && (
                        <BigStepper label={`${ex.bodyKg ? 'Extra-' : ''}${s.weightUnit === 'kg' ? 'Kilo' : 'Pfund'}`} value={fmt(toDisplayWeight(value.weightKg, s.weightUnit))} haptics={s.haptics} onMinus={() => changeWeight(-1)} onPlus={() => changeWeight(1)} />
                      )}
                      <BigStepper label={ex.timed ? 'Sekunden' : a.plan.kind === 'side' ? 'Wdh. je Seite' : 'Wiederholungen'} value={String(value.reps)} haptics={s.haptics} onMinus={() => changeReps(-1)} onPlus={() => changeReps(1)} />
                    </div>
                    <PlateRow exerciseId={ex.id} total={toDisplayWeight(value.weightKg, s.weightUnit)} settings={s} />
                  </section>
                )
              })}
            </div>
          )}

          {past && (
            <button type="button" className="tr-next tr-past" onClick={() => setPanel('past')}>
              <span><small>Dein Verlauf</small><strong>Bestes: {setWords(past.best.set, s)}</strong></span>
              {past.points.length > 1 && <Spark points={past.points} />}<Icon name="next" />
            </button>
          )}

          {nextId && (
            <button type="button" className="tr-next" onClick={() => setPanel('list')}>
              <span><small>Danach</small><strong>{getExercise(nextId).name}</strong></span><Icon name="next" />
            </button>
          )}
        </>
      )}

      {ex && (
        <div className="footer-actions">
          {rest && (
            <RestCard
              rest={rest}
              haptics={s.haptics}
              sound={s.sound}
              big={bigClock && !block && !party && !goalHit && !panel}
              onBig={showClock}
              reduce={s.reduceMotion}
              next={finished && nextId ? { label: 'Dann', value: softBreaks(getExercise(nextId).name), short: ['Pause', 'dann die nächste Übung'] } : now && !finished ? { label: `Dann Satz ${doneHere + 1}`, value: setText(value, ex.id), short: [`Satz ${doneHere + 1}`, setText(value, ex.id)] } : { label: 'Pause', value: 'Weiter geht’s', short: ['Pause', 'Weiter geht’s'] }}
              go={finished && nextId ? 'Zur nächsten Übung' : 'Zum Satz'}
              onSkip={() => {
                setRest(null)
                if (bigClock && finished && next >= 0) show(next)
              }}
              onAdd={() => setRest({ endsAt: rest.endsAt + 15000, total: rest.total + 15 })}
            />
          )}
          <motion.button
            className="btn-primary"
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              if (!finished) return void onLog()
              // Ein Doppeltipp beim letzten Satz soll nicht gleich weiterblättern
              if (busy.current) return
              if (next >= 0) show(next)
              else setPanel('end')
            }}
          >
            {finished ? (nextId ? 'Nächste Übung' : 'Training beenden') : isRun ? 'Speichern' : `Satz ${doneHere + 1} geschafft`}
          </motion.button>
          {finished && <button type="button" className="tr-more" onClick={() => setExtraFor(ex.id)}>{isRun ? 'Noch einen Eintrag' : 'Noch einen Satz machen'}</button>}
          {!finished && doneHere >= goal && <button type="button" className="tr-more" onClick={() => setExtraFor(null)}>Doch kein Extra-Satz</button>}
        </div>
      )}

      {block && <BlockHit key={block.id} data={block} reduce={s.reduceMotion} sound={s.sound} onDone={() => setBlock(null)} />}
      <AnimatePresence>
        {party && !block && <Celebration data={party} settings={s} onClose={() => setParty(null)} />}
        {goalHit && !block && !party && <GoalHit key={goalHit.id} data={goalHit} settings={s} onClose={() => setGoalHit(null)} />}
      </AnimatePresence>

      <ExercisePicker
        open={panel === 'add'}
        taken={workout.exerciseIds}
        onClose={() => setPanel(null)}
        onPick={(id) => {
          const at = workout.exerciseIds.indexOf(id)
          void addExerciseToWorkout(wid, id).then(() => show(at >= 0 ? at : count))
        }}
      />
      <ExercisePicker
        open={panel === 'swap' || panel === 'coach-swap'}
        similarTo={exId}
        title={`${ex?.name ?? 'Übung'} ersetzen durch`}
        taken={workout.exerciseIds}
        onClose={() => setPanel(null)}
        onPick={(id) => {
          if (exId && panel === 'coach-swap') {
            void chooseCoach(exId, 'swap')
            void swapForPlan(workout, exId, id)
          } else if (exId) void swapExerciseInWorkout(wid, exId, id)
          setPanel(null)
        }}
      />

      <Sheet open={panel === 'menu' && !!ex} title={ex?.name ?? ''} onClose={() => setPanel(null)}>
        {ex && !isRun && <Stepper label="Sätze heute" value={goal} step={1} min={1} max={SETPLAN.handMax} format={String} onChange={(n) => void setWorkoutGoal(wid, ex.id, n)} />}
        {nextId && !finished && <button className="btn-ghost" onClick={doLater}>Gerät besetzt, später machen</button>}
        {ex && coach?.kind === 'rest' && <button className="btn-ghost" onClick={() => { void chooseCoach(ex.id, 'keep'); setPanel(null) }}>Wieder normale Pausen</button>}
        <button className="btn-ghost" onClick={() => setPanel('swap')}>Andere Übung nehmen</button>
        {count > 1 && !finished && <button className="btn-ghost" onClick={drop}>Heute weglassen</button>}
        <button className="btn-ghost" onClick={() => setPanel('add')}>Übung hinzufügen</button>
        <button className="btn-primary" onClick={() => setPanel(null)}>Weitertrainieren</button>
      </Sheet>

      {ex && stall && (
        <CoachSheet
          open={panel === 'coach'} stall={stall} exercise={ex} workout={workout} settings={s}
          lighter={adviceFor(ex, 0, true)} usual={lastTime[0]?.weightKg ?? 0}
          onOther={() => setPanel('coach-swap')} onClose={() => setPanel(null)}
        />
      )}

      <Sheet open={panel === 'past' && !!past} title={ex?.name ?? ''} onClose={() => setPanel(null)}>
        {ex && past && <LiftHistory key={ex.id} lift={past} name={ex.name} settings={s} />}
        <button className="btn-primary" onClick={() => setPanel(null)}>Weitertrainieren</button>
      </Sheet>

      <Sheet open={panel === 'list'} title={title} onClose={() => setPanel(null)}>
        <div className="wk-list">
          {workout.exerciseIds.map((id, k) => (
            <button key={id} type="button" aria-current={k === i} onClick={() => show(k)}>
              <span>{getExercise(id).name}</span>
              {isOpen(id) ? <span className="muted plan-sets">{goalText(id)}</span> : <span className="wk-tick" aria-label="erledigt">✓</span>}
            </button>
          ))}
        </div>
        <button className="btn-ghost" onClick={() => setPanel(null)}>Schließen</button>
      </Sheet>

      <Sheet open={panel === 'sets' && !!ex} title={ex?.name ?? ''} onClose={() => setPanel(null)}>
        <section aria-label="Sätze dieser Übung">
          <div className="muted">Heute</div>
          {exSets.length === 0 && <div className="muted">Noch kein Satz.</div>}
          {exSets.map((x, k) => (
            <div key={x.id} className="set-row">
              <span className="logged">{k + 1}. {setLine(x)}{!!x.prs?.length && <span className="pr-tag">Rekord</span>}</span>
              <button type="button" className="del" aria-label={`Satz ${k + 1} löschen`} onClick={() => removeSet(x.id!)}>✕</button>
            </div>
          ))}
        </section>
        {lastTime.length > 0 && (
          <section aria-label="Letztes Mal">
            <div className="muted">Letztes Mal</div>
            {lastTime.map((x, k) => <div key={x.id} className="set-row"><span className="muted">{k + 1}. {setLine(x)}</span></div>)}
          </section>
        )}
        <p className="muted" style={{ margin: 0 }}>Vertippt? Lösch den Satz und trag ihn neu ein.</p>
        <button className="btn-ghost" onClick={() => setPanel(null)}>Schließen</button>
      </Sheet>

      <Sheet open={panel === 'end'} title="Training beenden?" onClose={() => setPanel(null)}>
        <p className="muted" style={{ margin: 0 }}>
          {sets.length === 0
            ? 'Du hast noch keinen Satz eingetragen. Das Training wird verworfen.'
            : `${trained.length} ${trained.length === 1 ? 'Satz' : 'Sätze'} in ${Math.max(1, Math.round((Date.now() - workout.startedAt) / 60000))} Minuten.${openIds.length ? ` Noch offen: ${openIds.map((id) => getExercise(id).name).join(', ')}. Das ist in Ordnung, was du geschafft hast, zählt.` : ''}`}
        </p>
        {mined.length > 0 && <div className="ore-row">{mined.map((l) => <span key={l.ore.id} className="ore-chip"><OreIcon id={l.ore.id} size={48} /><b className="num">{formatMoney(l.count, 1)}</b><small>{l.ore.name}</small></span>)}</div>}
        <button className="btn-primary" onClick={onFinish}>{sets.length === 0 ? 'Verwerfen' : 'Training beenden'}</button>
        <button className="btn-ghost" onClick={() => setPanel(null)}>Weitertrainieren</button>
      </Sheet>
    </div>
  )
}
