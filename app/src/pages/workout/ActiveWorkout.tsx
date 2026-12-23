import { motion, AnimatePresence } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getExercise } from '../../config/exercises'
import { evaluateSet } from '../../db/progress'
import { AUTOREG, DELOAD, PROGRESSION, RUN_KG_PER_KM } from '../../config/balance'
import { CARD_BY_ID, RARITY } from '../../config/draft'
import { db } from '../../db/db'
import { ensureDraft, pickCard, redrawOffer, setCardPlayed, skipDraft } from '../../db/draft'
import { activeRun, useRun } from '../../db/run'
import { RELIC_FX } from '../../config/run'
import { adjustNext, fitToTank, type Adjustment } from '../../game/autoreg'
import { bossHp, bossTarget, runMoment, withPatience } from '../../game/run'
import { DraftCardFace } from '../../ui/DraftCardFace'
import { lightWorkoutIds } from '../../db/insights'
import { dayNumber } from '../../lib/date'
import { deloadTarget, inDeload } from '../../game/deload'
import { recommendedRest } from '../../game/rest'
import { warmupPlan } from '../../game/warmup'
import { useQuestSnapshot } from '../../db/history'
import { useProfile } from '../../db/settings'
import type { SetRecord, Settings, WorkoutRecord } from '../../db/types'
import {
  addExerciseToWorkout, swapExerciseInWorkout, deleteSet, discardWorkout, finishWorkout, getExerciseHistory, lastSessionSets, logSet,
  useExerciseHistory, useStreak, useToday, useWorkoutSets,
} from '../../db/workouts'
import { ghostDelta, ghostFor, type Ghost } from '../../game/ghost'
import { levelFromXp } from '../../game/level'
import { epley1RM, paceSecPerKm, setVolume } from '../../game/strength'
import { detectStall, suggestNext, type SuggestionKind } from '../../game/suggest'
import {
  displayToKm, formatClock, formatPace, formatVolume, formatWeight, fromDisplayWeight, fmt, kmToDisplay,
  stepInKg, toDisplayWeight, weightStepDisplay,
} from '../../lib/format'
import { buzz } from '../../lib/haptics'
import { playSound } from '../../lib/sound'
import { Celebration, type CelebrationData } from '../../ui/Celebration'
import { Sheet } from '../../ui/Sheet'
import { BossBar } from '../../ui/BossBar'
import { XpBar } from '../../ui/XpBar'
import { BigStepper } from './BigStepper'
import { ExercisePicker } from './ExercisePicker'
import { RestCard, type RestState } from './RestCard'

/** Schutz vor versehentlichem Doppeltipp auf "Satz abschließen" */
const DOUBLE_TAP_MS = 500

const SUGGEST_NOTE = {
  'more-weight': 'Zeit für mehr Gewicht',
  'more-reps': 'Ziel für heute',
  hold: 'Letztes Mal war es am Limit, halte das Niveau',
  'less-weight': 'Etwas leichter, saubere Wiederholungen zuerst',
  tank: 'passend zum Tank-Ziel dieser Run-Woche',
} as const

const ADJUST_NOTE = {
  up: 'war leicht, da geht mehr',
  down: 'war zu schwer, so bleibt es sauber',
  same: 'Gewicht passt',
} as const

const RIR_LABEL = ['0', '1', '2', '3', '4+']

/** Wie viele Wiederholungen wären noch gegangen? Das steuert den nächsten Vorschlag. */
function EffortPicker({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div className="effort" role="radiogroup" aria-label="Wiederholungen im Tank">
      <span className="eyebrow">Noch im Tank</span>
      <div className="effort-row">
        {RIR_LABEL.map((label, v) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={value === v}
            aria-label={v === 0 ? 'Keine mehr, bis ans Versagen' : v === PROGRESSION.maxRir ? 'Vier oder mehr' : `${v} ${v === 1 ? 'Wiederholung' : 'Wiederholungen'}`}
            className={`chip ${value === v ? 'on' : ''}`}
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
  const boss = useQuestSnapshot(useToday())?.boss
  const [hit, setHit] = useState<{ id: number; text: string } | null>(null)
  const [swap, setSwap] = useState(false)

  const [idx, setIdx] = useState(0)
  const count = workout.exerciseIds.length
  const i = Math.min(idx, Math.max(0, count - 1))
  const exId = workout.exerciseIds[i]
  const ex = exId ? getExercise(exId) : null
  const isRun = ex?.type === 'run'
  const history = useExerciseHistory(exId)
  const ghost = history && ex && !isRun ? ghostFor(history, ex.id, wid, workout.startedAt) : null
  const draft = workout.draft
  useEffect(() => {
    if (!draft) void ensureDraft(db, wid)
  }, [draft, wid])
  const choosing = !!draft && !draft.picked && !draft.skipped && sets.length === 0
  const myCard = draft?.picked ? CARD_BY_ID[draft.picked] : undefined
  const run = useRun(dayNumber(workout.startedAt))
  const relic = (id: string) => !!run?.run.relics.includes(id)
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
  const [panel, setPanel] = useState<'status' | 'sets' | null>(null)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [flash, setFlash] = useState(0)
  const [fly, setFly] = useState<{ id: number; text: string } | null>(null)
  const [party, setParty] = useState<CelebrationData | null>(null)
  const busy = useRef(false)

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
  const nextAfter = (id: string, set: Pick<SetRecord, 'weightKg' | 'reps' | 'rir'>, targetRir: number, patient: boolean): Adjustment | 'ask' | null => {
    const e = getExercise(id)
    if (lightNow || e.timed || e.type === 'run') return null
    const a = adjustNext({ set, type: e.type, goal: s.goal, stepKg: stepInKg(e.stepKg, s.weightUnit), targetRir, bodyKg: e.bodyKg }) ?? 'ask'
    // Relikt Geduld: mehr Gewicht erst in der nächsten Einheit
    return patient && a !== 'ask' && a.kind === 'up' ? { weightKg: set.weightKg, reps: set.reps, kind: 'same' } : a
  }

  // Startwerte: Werte aus diesem Workout, sonst Vorschlag aus der letzten Einheit, sonst Standard.
  useEffect(() => {
    if (!exId) return
    const e = getExercise(exId)
    let alive = true
    void Promise.all([getExerciseHistory(exId), lightWorkoutIds(db), activeRun(db, dayNumber(workout.startedAt))]).then(([all, light, r]) => {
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
        setDistanceKm(latest?.distanceKm ?? 5)
        setDurationSec(latest?.durationSec ?? 1800)
        return
      }
      const step = stepInKg(e.stepKg, s.weightUnit)
      let next: { weightKg: number; reps: number; kind: SuggestionKind | 'tank' } | null = suggestNext(previous, e.type, s.goal, step, e.timed)
      if (next && r?.relics.includes('geduld')) {
        const older = lastSessionSets(all.filter((x) => !light.has(x.workoutId) && x.workoutId !== previous[0].workoutId), wid)
        next = withPatience(suggestNext(previous, e.type, s.goal, step, e.timed), suggestNext(older, e.type, s.goal, step, e.timed), previous)
      }
      const m = r && runMoment(r.startDay, dayNumber(workout.startedAt))
      const targetRir = m ? m.rir : AUTOREG.targetRir
      if (next && m?.phase === 'build' && !e.timed) {
        const fit = fitToTank(next, previous, { type: e.type, goal: s.goal, stepKg: step, targetRir, bodyKg: e.bodyKg })
        if (fit.weightKg !== next.weightKg || fit.reps !== next.reps) next = { ...fit, kind: 'tank' }
      }
      const adj = current.length && latest ? nextAfter(exId, latest, targetRir, !!r?.relics.includes('geduld')) : null
      setAdjust(adj)
      const lightGoal = lightNow ? deloadTarget(previous, e.stepKg, DELOAD.suggestedLoad) : null
      const start = current.length ? (adj && adj !== 'ask' ? adj : latest) : (lightGoal ?? next ?? latest)
      setHint(
        lightGoal
          ? `Leichte Woche: ${setText(lightGoal, exId)} · etwa ${Math.round(DELOAD.suggestedLoad * 100)} % deines letzten Gewichts, saubere Technik`
          : next
            ? `Vorschlag: ${setText(next, exId)} · ${next.kind === 'hold' && r?.relics.includes('geduld') ? 'Halte das Niveau, bis es sicher sitzt' : SUGGEST_NOTE[next.kind]}`
            : null,
      )
      const w0 = start?.weightKg ?? e.startKg
      const r0 = start?.reps ?? (e.timed ? 30 : 8)
      setWeightKg(w0)
      setReps(r0)
      setWorkTarget({ weightKg: w0, reps: r0 })
    })
    return () => {
      alive = false
    }
    // Nur beim Wechsel der Übung vorbelegen, nie während der Eingabe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exId, lightNow])

  const lastTime = history && exId ? lastSessionSets(history, wid) : []
  const setLine = (x: SetRecord) => {
    if (x.distanceKm) return `${fmt(kmToDisplay(x.distanceKm, s.distanceUnit))} ${s.distanceUnit} · ${formatClock(x.durationSec ?? 0)} · ${formatPace(paceSecPerKm(x.durationSec ?? 0, x.distanceKm), s.distanceUnit)}`
    return `${setText(x, x.exerciseId)}${typeof x.rir === 'number' ? ` · ${x.rir >= PROGRESSION.maxRir ? '4+' : x.rir} im Tank` : ''}`
  }
  const exSets = sets.filter((x) => x.exerciseId === exId)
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
    ...(isRun ? { warmup: false, weightKg: 0, reps: 0, distanceKm, durationSec } : { warmup, weightKg, reps, ...(!warmup && rir !== null ? { rir } : {}) }),
  }
  const previewXp = entry && history ? evaluateSet(workout, { ...entry, loggedAt: now }, history, sets).xp.total : 0

  const onLog = async () => {
    if (!ex || !entry || busy.current) return
    busy.current = true
    setTimeout(() => (busy.current = false), DOUBLE_TAP_MS)
    buzz(s.haptics, 25)
    // Sofortige Rückmeldung, ohne auf die Datenbank zu warten: Blitz, Pausentimer, Aufwärm-Schalter.
    setFlash((f) => f + 1)
    if (ex.type !== 'run') {
      const factor = ex.type === 'compound' && relic('sanduhr') ? RELIC_FX.sanduhr : ex.type === 'isolation' && relic('taktgeber') ? RELIC_FX.taktgeber : 1
      const adv = recommendedRest({ baseSec: s.restSeconds[ex.type], reps, rir: warmup ? null : rir, warmup, timed: ex.timed, factor })
      setRest({ endsAt: Date.now() + adv.sec * 1000, total: adv.sec, note: `${adv.note} (${formatClock(adv.sec)})` })
    }
    const damage = isRun ? distanceKm * RUN_KG_PER_KM : warmup ? 0 : setVolume(weightKg, reps)
    // Nach einem Aufwärmsatz wieder das Arbeitsgewicht einstellen
    if (warmup && workTarget) {
      setWeightKg(workTarget.weightKg)
      setReps(workTarget.reps)
    }
    if (!isRun && !warmup) {
      // Direkt den nächsten Satz einstellen. Der Tank wird je Satz neu abgefragt, ein alter Wert würde falsch rechnen.
      const adj = nextAfter(ex.id, { weightKg, reps, ...(rir !== null ? { rir } : {}) }, run ? run.moment.rir : AUTOREG.targetRir, relic('geduld'))
      setAdjust(adj)
      setRir(null)
      if (adj && adj !== 'ask') {
        setWeightKg(adj.weightKg)
        setReps(adj.reps)
        setWorkTarget({ weightKg: adj.weightKg, reps: adj.reps })
      } else setWorkTarget({ weightKg, reps })
    }
    setWarmup(false)
    const r = await logSet(entry)
    if (damage > 0) {
      setHit({ id: r.setId, text: formatWeight(damage, s.weightUnit) })
      setTimeout(() => setHit((h) => (h?.id === r.setId ? null : h)), 1200)
    }
    const leveled = levelFromXp(r.xpAfter).level > levelFromXp(r.xpBefore).level
    if (r.bigMoment || leveled) {
      setParty({
        record: r.bigMoment ? { exercise: ex.name, prs: r.prs, timed: ex.timed } : undefined,
        xpGained: r.xp.total,
        xpBefore: r.xpBefore,
        xpAfter: r.xpAfter,
        streakDays: streak?.days ?? 0,
      })
    } else if (r.xp.total > 0) {
      playSound(s.sound, 'set')
      setFly({ id: r.setId, text: `+${r.xp.total} XP${r.prs.length ? ' · Rekord!' : ''}` })
    }
  }

  const onFinish = async () => {
    if (sets.length === 0) {
      await discardWorkout(wid)
      nav('/', { replace: true })
      return
    }
    const xp = await finishWorkout(wid)
    nav(`/workout/fertig/${wid}`, { replace: true, state: xp })
  }

  const goNext = () => {
    setRest(null)
    if (i < count - 1) setIdx(i + 1)
    else setConfirmEnd(true)
  }

  const elapsed = (now - workout.startedAt) / 1000
  const oneRm =
    !isRun && !ex?.bodyKg && weightKg > 0 ? formatWeight(Math.round(epley1RM(weightKg, reps)), s.weightUnit) : undefined
  const nextSetNo = exSets.filter((x) => !x.warmup).length + 1
  const warmSteps =
    ex && !isRun && ex.type === 'compound' && !ex.bodyKg && !ex.timed && workTarget ? warmupPlan(workTarget.weightKg, ex.stepKg, relic('anlauf') ? RELIC_FX.anlauf : undefined) : []
  const warmDone = exSets.filter((x) => x.warmup).length
  const warmNext = exSets.every((x) => x.warmup) && warmDone < warmSteps.length ? warmSteps[warmDone] : null

  const runBoss = run?.moment.phase === 'boss' && ex && run.run.bossExerciseId === ex.id ? bossTarget(run.run.startBest, stepInKg(ex.stepKg, s.weightUnit)) : null

  const bossSet = runBoss && workTarget?.weightKg === runBoss.weightKg && workTarget.reps === runBoss.reps
  const tip = bossSet && runBoss ? `Boss-Satz eingestellt: ${formatWeight(runBoss.weightKg, s.weightUnit)} × ${runBoss.reps}` : hint
  const noWork = exSets.every((x) => x.warmup)
  const adjustText = adjust === 'ask'
    ? 'Tippe vor dem Abschließen auf „Noch im Tank“, dann passt sich der nächste Satz an.'
    : adjust && ex ? `Nächster Satz: ${setText(adjust, ex.id)} · ${ADJUST_NOTE[adjust.kind]}` : null

  /** Genau eine Hinweiszeile, das Wichtigste zuerst. */
  const coach: { title: string; small?: string | null; action?: { label: string; run: () => void } } | null =
    !ex || isRun
      ? null
      : runBoss && run?.outcome === 'won'
        ? { title: 'Boss besiegt!', small: 'Beende dein Workout und schließe danach den Run ab.' }
        : runBoss && !bossSet
          ? {
              title: `Boss: ${formatWeight(runBoss.weightKg, s.weightUnit)} × ${runBoss.reps} schlägt dein altes Ich`,
              small: (!noWork && adjustText) || 'Nur sauber und gut aufgewärmt. Fühlt es sich heute nicht gut an, lass es.',
              action: {
                label: 'Einstellen',
                run: () => {
                  setWarmup(false)
                  setWeightKg(runBoss.weightKg)
                  setReps(runBoss.reps)
                  setWorkTarget(runBoss)
                },
              },
            }
          : warmup
            ? workTarget && { title: `Danach weiter mit ${setText(workTarget, ex.id)}` }
            : warmNext
              ? {
                  title: `Aufwärmen ${warmDone + 1} von ${warmSteps.length}: ${formatWeight(warmNext.weightKg, s.weightUnit)} × ${warmNext.reps}`,
                  small: tip,
                  action: {
                    label: 'Laden',
                    run: () => {
                      setWarmup(true)
                      setWeightKg(warmNext.weightKg)
                      setReps(warmNext.reps)
                    },
                  },
                }
              : !noWork
                ? adjustText ? { title: adjustText } : null
                : tip
                  ? { title: tip, action: stall ? { label: 'Tipps', run: () => setPanel('sets') } : undefined }
                  : null

  const cardBanner = myCard && (
    <section className="card draft-banner" style={{ '--rar': RARITY[myCard.rarity].color } as React.CSSProperties} aria-label="Deine Karte">
      <div>
        <div className="eyebrow" style={{ color: 'var(--rar)' }}>Deine Karte</div>
        <strong>{myCard.name}</strong>
        <div className="muted" style={{ fontSize: 14 }}>{myCard.text}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={!!draft?.played}
        className={`chip ${draft?.played ? 'on' : ''}`}
        onClick={() => void setCardPlayed(db, wid, !draft?.played)}
      >
        {draft?.played ? 'Erfüllt ✓' : 'Erfüllt?'}
      </button>
    </section>
  )
  const lv = levelFromXp(profile?.xp ?? 0)

  return (
    <div className="app wk">
      <div className="workout-top">
        <header className="header">
          <div>
            <div className="eyebrow">
              {workout.session}{count > 0 ? ` · Übung ${i + 1} von ${count}` : ''}
            </div>
            <h1>{ex ? ex.name : 'Noch keine Übung'}</h1>
          </div>
          <div className="header-right">
            {ex && (
              <button className="icon-btn small" aria-label="Übung ersetzen" onClick={() => setSwap(true)}>⇄</button>
            )}
            <span className="num" style={{ color: 'var(--cyan)', fontSize: 22 }} aria-label="Trainingsdauer">
              {formatClock(elapsed)}
            </span>
          </div>
        </header>

        {count > 0 && (
          <nav className="segments" aria-label="Übungen">
            {workout.exerciseIds.map((id, k) => {
              const done = sets.some((x) => x.exerciseId === id && !x.warmup)
              return (
                <button
                  key={id}
                  type="button"
                  aria-label={`${getExercise(id).name}${done ? ' (erledigt)' : ''}`}
                  aria-current={k === i}
                  className={`seg ${k === i ? 'now' : done ? 'done' : ''}`}
                  onClick={() => { setIdx(k); setRest(null) }}
                />
              )
            })}
          </nav>
        )}

        <button type="button" className="wk-status" aria-label="Level, Boss und Karte ansehen" onClick={() => setPanel('status')}>
          <span className="num">Lv {lv.level}</span>
          <span className="bar xp"><motion.div initial={false} animate={{ width: `${lv.progress * 100}%` }} transition={{ duration: 0.6 }} /></span>
          {boss && (
            <>
              <span className="num" style={{ color: 'var(--pink)' }}>Boss</span>
              <span className="bar boss"><motion.div initial={false} animate={{ width: `${boss.hpPercent}%` }} transition={{ duration: 0.5 }} /></span>
            </>
          )}
          {myCard && <span className={`wk-card ${draft?.played ? 'on' : ''}`}>{draft?.played ? '✓ ' : ''}{myCard.name}</span>}
          <span aria-hidden="true" className="muted">›</span>
          <AnimatePresence>
            {hit && (
              <motion.span
                key={hit.id}
                className="boss-hit"
                aria-hidden="true"
                initial={{ opacity: 0, y: 4, scale: 0.8 }}
                animate={{ opacity: [0, 1, 1, 0], y: -12, scale: 1 }}
                transition={{ duration: 1.1 }}
              >
                −{hit.text}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>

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
          <div className="wk-sets">
            <button type="button" className="wk-setsbtn" onClick={() => setPanel('sets')} aria-label="Sätze dieser Übung ansehen">
              <strong>{isRun ? `Lauf ${nextSetNo}` : warmup ? 'Aufwärmsatz' : `Satz ${nextSetNo}`}</strong>
              <span className="muted">
                {exSets.length === 0
                  ? 'Letztes Mal ansehen'
                  : isRun
                    ? `${exSets.length} gespeichert`
                    : exSets.slice(-2).map((x) => `${x.warmup ? 'A ' : ''}${setText(x, x.exerciseId)}`).join(' · ')}
              </span>
              <span aria-hidden="true" className="muted">›</span>
            </button>
            {!isRun && (
              <button type="button" role="switch" aria-checked={warmup} className={`chip ${warmup ? 'on' : ''}`} onClick={() => setWarmup(!warmup)}>
                Aufwärmen
              </button>
            )}
          </div>

          {isRun ? (
            <>
              <BigStepper
                label="Distanz"
                value={fmt(kmToDisplay(distanceKm, s.distanceUnit))}
                unit={s.distanceUnit}
                haptics={s.haptics}
                onMinus={() => changeDistance(-1)}
                onPlus={() => changeDistance(1)}
              />
              <BigStepper
                label="Zeit"
                value={formatClock(durationSec)}
                unit="min"
                haptics={s.haptics}
                onMinus={() => setDurationSec(Math.max(60, durationSec - 60))}
                onPlus={() => setDurationSec(durationSec + 60)}
              />
              <div className="card muted">
                Pace: <strong style={{ color: 'var(--text)' }}>{formatPace(paceSecPerKm(durationSec, distanceKm), s.distanceUnit)}</strong>
              </div>
            </>
          ) : (
            <>
              {coach && (
                <div className="preview wk-coach" role="status">
                  <span>
                    {coach.title}
                    {coach.small && <small>{coach.small}</small>}
                  </span>
                  {coach.action && <button type="button" className="btn-ghost small" onClick={coach.action.run}>{coach.action.label}</button>}
                </div>
              )}
              {(ex.stepKg > 0 || weightKg > 0) && (
                <BigStepper
                  label={ex.bodyKg ? 'Zusatzgewicht' : 'Gewicht'}
                  value={fmt(toDisplayWeight(weightKg, s.weightUnit))}
                  unit={s.weightUnit}
                  haptics={s.haptics}
                  big
                  onMinus={() => changeWeight(-1)}
                  onPlus={() => changeWeight(1)}
                />
              )}
              <BigStepper
                label={ex.timed ? 'Sekunden' : 'Wiederholungen'}
                value={String(reps)}
                haptics={s.haptics}
                big
                onMinus={() => setReps(Math.max(repStep, reps - repStep))}
                onPlus={() => setReps(Math.min(ex.timed ? 600 : 99, reps + repStep))}
              />
              {!warmup && <EffortPicker value={rir} onChange={setRir} />}
              {rest ? (
                <RestCard
                  rest={rest}
                  haptics={s.haptics}
                  sound={s.sound}
                  onSkip={() => setRest(null)}
                  onAdd={() => setRest({ ...rest, endsAt: rest.endsAt + 15000, total: rest.total + 15 })}
                />
              ) : (
                ghost && !warmup && !lightNow && <GhostChip ghost={ghost} weightKg={weightKg} reps={reps} s={s} timed={!!ex.timed} />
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
            onClick={() => void onLog()}
          >
            {warmup && !isRun ? 'Aufwärmsatz speichern' : `${isRun ? 'Lauf speichern' : 'Satz abschließen'} · +${previewXp} XP`}
          </motion.button>
        )}
        <div className="two-btns">
          {ex && (
            <button className="btn-ghost" onClick={goNext}>{i < count - 1 ? 'Weiter' : 'Fertig'}</button>
          )}
          <button className="btn-ghost" onClick={() => setPicker(true)}>+ Übung</button>
          <button className="btn-ghost" onClick={() => setConfirmEnd(true)}>Beenden</button>
        </div>
      </div>

      <AnimatePresence>
        {fly && (
          <motion.div
            key={fly.id}
            className="xp-fly"
            aria-hidden="true"
            initial={{ opacity: 0, y: 0, scale: 0.7 }}
            animate={{ opacity: [0, 1, 1, 0], y: 270 - window.innerHeight, scale: [0.7, 1.25, 1, 0.6] }}
            transition={{ duration: 0.85, ease: 'easeInOut' }}
            onAnimationComplete={() => setFly(null)}
          >
            {fly.text}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {party && <Celebration data={party} settings={s} onClose={() => setParty(null)} />}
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

      <ExercisePicker
        open={swap}
        title={`${ex?.name ?? 'Übung'} ersetzen durch`}
        taken={workout.exerciseIds}
        onClose={() => setSwap(false)}
        onPick={(id) => {
          if (exId) void swapExerciseInWorkout(wid, exId, id)
          setSwap(false)
          setRest(null)
        }}
      />

      <Sheet open={choosing} locked title="Zieh deine Karte" onClose={() => void skipDraft(db, wid)}>
        <p className="muted" style={{ margin: 0 }}>
          {run ? 'Aus deinem Run-Deck. Eine kleine Aufgabe, ohne mehr Training.' : 'Eine kleine Aufgabe für diese Einheit, ohne mehr Training. Wähle eine, du kannst es auch lassen.'}
        </p>
        <div className="dcards">
          {(draft?.offer ?? []).map((id) => CARD_BY_ID[id] && (
            <DraftCardFace key={id} card={CARD_BY_ID[id]} label={run?.run.deck.some((c) => c.id === id && c.plus) ? 'Verbessert: zählt doppelt für die Glücksleiste' : undefined} onClick={() => void pickCard(db, wid, id)} />
          ))}
        </div>
        {relic('zweiter-blick') && !draft?.redrawn && (
          <button className="btn-ghost" onClick={() => void redrawOffer(db, wid)}>Neue Karten ziehen (1×)</button>
        )}
        <button className="btn-ghost" onClick={() => void skipDraft(db, wid)}>Ohne Karte starten</button>
      </Sheet>

      <Sheet open={panel === 'status'} title="Stand" onClose={() => setPanel(null)}>
        {profile && <XpBar xp={profile.xp} />}
        {boss && <BossBar boss={boss} hit={null} />}
        {run && (
          <div className="run-line" style={{ padding: 0 }}>
            <strong>Run · Woche {run.moment.week}</strong> {run.moment.text}
            {runBoss && ` Der Boss hat noch ${bossHp(run.score, run.run.startBest)} LP.`}
          </div>
        )}
        {cardBanner}
        <button className="btn-ghost" onClick={() => setPanel(null)}>Schließen</button>
      </Sheet>

      <Sheet open={panel === 'sets' && !!ex} title={ex?.name ?? ''} onClose={() => setPanel(null)}>
        <section aria-label="Sätze dieser Übung">
          <div className="eyebrow">Heute</div>
          {exSets.length === 0 && <div className="muted" style={{ marginTop: 6 }}>Noch kein Satz.</div>}
          {exSets.map((x, k) => (
            <div key={x.id} className="set-row">
              <span className={x.warmup ? 'muted' : 'logged'}>
                {x.warmup ? 'Aufwärmen' : `${isRun ? 'Lauf' : 'Satz'} ${exSets.slice(0, k + 1).filter((y) => !y.warmup).length}`} · {setLine(x)}
                {!!x.prs?.length && <span className="pr-tag">PR</span>}
              </span>
              <button type="button" className="del" aria-label="Satz löschen" onClick={() => void deleteSet(x.id!)}>✕</button>
            </div>
          ))}
        </section>
        {lastTime.length > 0 && (
          <section aria-label="Letztes Mal">
            <div className="eyebrow">Letztes Mal</div>
            {lastTime.map((x, k) => (
              <div key={x.id} className="set-row"><span className="muted">{isRun ? 'Lauf' : 'Satz'} {k + 1} · {setLine(x)}</span></div>
            ))}
          </section>
        )}
        {oneRm && <div className="muted">Geschätztes 1RM mit der aktuellen Einstellung: {oneRm}</div>}
        {stall && (
          <div className="preview stall">
            <strong>{stall.sessions} Einheiten ohne neue Bestleistung.</strong> Das ist normal. Probier: eine Minute länger Pause, eine leichte Woche (Deload),
            oder tausche die Übung mit ⇄ gegen eine Variante. Guter Schlaf und genug Essen zählen genauso.
          </div>
        )}
        <button className="btn-ghost" onClick={() => setPanel(null)}>Schließen</button>
      </Sheet>

      <Sheet open={confirmEnd} title="Workout beenden?" onClose={() => setConfirmEnd(false)}>
        <p className="muted" style={{ margin: 0 }}>
          {sets.length === 0
            ? 'Du hast noch keinen Satz geloggt. Das Workout wird verworfen.'
            : `${working.length} ${working.length === 1 ? 'Arbeitssatz' : 'Arbeitssätze'} · ${formatVolume(totalVolume, s.weightUnit)} Volumen · ${formatClock(elapsed)}`}
        </p>
        {sets.length > 0 && cardBanner}
        <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => void onFinish()}>
          {sets.length === 0 ? 'Verwerfen' : 'Workout beenden'}
        </button>
        <button className="btn-ghost" onClick={() => setConfirmEnd(false)}>Weitertrainieren</button>
      </Sheet>
    </div>
  )
}
