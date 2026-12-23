import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CARD_BY_ID, CARD_TYPE, RARITY, type CardType } from '../config/draft'
import { getExercise } from '../config/exercises'
import { COMBO_NAME, RELIC_BY_ID, RUN } from '../config/run'
import { db } from '../db/db'
import { abandonRun, finishRun, pickRelic, startRun, tickRun, useBossCandidates, usePastRuns, useRun, type RunView } from '../db/run'
import type { RunRecord, Settings } from '../db/types'
import { useToday } from '../db/workouts'
import { bossHp, bossTarget, phaseWeek, weekRange } from '../game/run'
import { dateOfDay } from '../lib/date'
import { formatWeight, stepInKg } from '../lib/format'
import { RunReward } from '../ui/RunReward'
import { Sheet } from '../ui/Sheet'

const day = (d: number) => dateOfDay(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })
const OUTCOME = {
  won: 'Boss besiegt: Du bist stärker als beim Start.',
  stood: 'Boss herausgefordert. Beim nächsten Mal fällt er.',
  none: 'Trainingsblock geschafft.',
} as const

function RunMap({ week }: { week: number }) {
  return (
    <div className="run-map" role="list" aria-label="Wochen des Runs">
      {RUN.weeks.map((w, i) => (
        <div
          key={i}
          role="listitem"
          aria-current={i + 1 === week ? 'step' : undefined}
          className={`run-node ${w.phase} ${i + 1 < week ? 'past' : i + 1 === week ? 'now' : ''}`}
        >
          <b>{i + 1 < week ? '✓' : i + 1}</b>
          {w.name}
        </div>
      ))}
    </div>
  )
}

function StartRun({ s, today }: { s: Settings; today: number }) {
  const list = useBossCandidates(today)
  const [pick, setPick] = useState<string | null>(null)
  const boss = pick ?? list?.[0]?.id
  if (!list) return null
  return (
    <>
      <section className="card run-list">
        <strong style={{ fontSize: 18 }}>Fünf Wochen, ein Ziel: dein altes Ich schlagen</strong>
        <RunMap week={0} />
        <span className="muted">
          Drei Wochen steigerst du dich, eine Woche erholst du dich, dann trittst du gegen deine heutige Bestleistung an.
          Nach jedem Plan-Workout wächst dein Kartendeck. Relikte verändern, wie die App dein Training plant.
        </span>
        <span className="muted">Du kannst nicht verlieren. Jeder Run mit mindestens {RUN.minWorkouts} Einheiten endet mit einer Truhe, und deine ersten vier schalten neue Karten frei.</span>
      </section>

      {list.length === 0 ? (
        <div className="card muted">
          Für den Boss brauche ich eine Grundübung mit Gewicht, die du schon einmal trainiert hast, zum Beispiel Bankdrücken. Mach ein Workout, danach kann es losgehen.
        </div>
      ) : (
        <>
          <section className="section">
            <h2>Wähle deinen Boss</h2>
            <div className="run-list" role="radiogroup" aria-label="Boss-Übung">
              {list.slice(0, 6).map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={boss === c.id} className={`run-pick ${boss === c.id ? 'on' : ''}`} onClick={() => setPick(c.id)}>
                  <strong>{getExercise(c.id).name}</strong>
                  <span className="muted">1RM etwa {formatWeight(Math.round(c.best), s.weightUnit)}</span>
                </button>
              ))}
            </div>
          </section>
          <button className="btn-primary" onClick={() => boss && void startRun(db, boss, today)}>Run starten</button>
        </>
      )}
    </>
  )
}

function ActiveRun({ v, s, today }: { v: RunView; s: Settings; today: number }) {
  const { run, moment: m } = v
  const [confirm, setConfirm] = useState(false)
  const boss = getExercise(run.bossExerciseId)
  const goal = bossTarget(run.startBest, stepInKg(boss.stepKg, s.weightUnit))
  const bossFrom = weekRange(run.startDay, phaseWeek('boss')).from
  const hp = bossHp(v.score, run.startBest)
  const offer = run.relicOffers.find((o) => !o.picked)
  const open = run.rewards.filter((r) => r.done == null)
  /** In der Boss-Woche ist er das Wichtigste */
  const bossFirst = m.phase === 'boss'
  const bossCard = (
    <section className="card run-boss" aria-label="Boss">
      <div className="card-row">
        <span className="eyebrow" style={{ color: 'var(--pink)' }}>Boss · Dein altes Ich</span>
        <span className="num">{hp} LP</span>
      </div>
      <strong className="boss-name">{boss.name}</strong>
      <div className="bar boss slim" role="progressbar" aria-valuenow={hp} aria-valuemin={0} aria-valuemax={100} aria-label="Lebenspunkte des Bosses">
        <motion.div initial={false} animate={{ width: `${hp}%` }} transition={{ duration: 0.8 }} />
      </div>
      <span className="muted" style={{ fontSize: 14 }}>
        {v.outcome === 'won'
          ? 'Besiegt! Du hast deine alte Bestleistung übertroffen.'
          : m.phase === 'boss'
            ? `Schlag ihn mit ${formatWeight(goal.weightKg, s.weightUnit)} × ${goal.reps} oder etwas Gleichwertigem.`
            : `Ab ${day(bossFrom)} kannst du ihn angreifen. Dein Ziel: ${formatWeight(goal.weightKg, s.weightUnit)} × ${goal.reps}.`}
      </span>
      {v.outcome !== 'none' && v.workouts < RUN.minWorkouts && (
        <span className="muted" style={{ fontSize: 14 }}>Abschließen kannst du ab {RUN.minWorkouts} Einheiten im Run, bisher sind es {v.workouts}.</span>
      )}
      {v.canFinish && v.outcome === 'stood' && (
        <span className="muted" style={{ fontSize: 14 }}>Herausgefordert! Das gibt eine Silbertruhe. Besiegst du ihn noch diese Woche, wird es Gold.</span>
      )}
      {v.canFinish && (
        <button className={v.outcome === 'won' ? 'btn-primary' : 'btn-ghost'} onClick={() => void finishRun(db, run.id!, today)}>Run abschließen</button>
      )}
    </section>
  )
  return (
    <>
      <section className="card run-list">
        <RunMap week={m.week} />
        <div>
          <strong style={{ fontSize: 18 }}>Woche {m.week}: {m.name}</strong>
          <div className="muted">{m.text} {m.daysLeft === 1 ? 'Letzter Tag dieser Woche.' : `Noch ${m.daysLeft} Tage.`}</div>
        </div>
      </section>

      {bossFirst && bossCard}

      {offer && (
        <section className="section">
          <h2>Wähle ein Relikt</h2>
          <div className="run-list">
            {offer.offer.map((id) => RELIC_BY_ID[id] && (
              <button key={id} type="button" className="relic" onClick={() => void pickRelic(db, run.id!, id)}>
                <strong>{RELIC_BY_ID[id].name}</strong>
                <span>{RELIC_BY_ID[id].text}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {open[0] && <RunReward key={open[0].workoutId} run={run} workoutId={open[0].workoutId} />}
      {open.length > 1 && <div className="muted">Danach {open.length === 2 ? 'wartet noch eine Belohnung' : `warten noch ${open.length - 1} Belohnungen`}.</div>}

      {!bossFirst && bossCard}

      <section className="card run-list" aria-label="Kombo der Woche">
        <div className="card-row">
          <span className="eyebrow">Kombo der Woche</span>
          <span className="muted">{v.combo.done ? 'Geschafft' : `${v.combo.size} gleichen Typs`}</span>
        </div>
        {(Object.keys(CARD_TYPE) as CardType[]).map((t) => (
          <div className="card-row" key={t}>
            <span>{CARD_TYPE[t]} <span className="muted">· {COMBO_NAME[t]}</span></span>
            <span className="combo-dots" role="img" aria-label={`${Math.min(v.combo.count[t], v.combo.size)} von ${v.combo.size}`}>
              {Array.from({ length: v.combo.size }, (_, i) => <i key={i} className={i < v.combo.count[t] ? 'on' : ''} />)}
            </span>
          </div>
        ))}
        <span className="muted" style={{ fontSize: 13 }}>{v.combo.size} erfüllte Karten eines Typs geben eine Truhe, einmal je Woche. Es zählen nur Plan-Workouts.</span>
      </section>

      {run.relics.length > 0 && (
        <section className="section">
          <h2>Deine Relikte</h2>
          <div className="run-list">
            {run.relics.map((id) => RELIC_BY_ID[id] && (
              <div key={id} className="relic"><strong>{RELIC_BY_ID[id].name}</strong><span>{RELIC_BY_ID[id].text}</span></div>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <h2>Dein Deck ({run.deck.length})</h2>
        <div className="card">
          {run.deck.map((c) => {
            const card = CARD_BY_ID[c.id]
            return card && (
              <div className="deck-row" key={c.id}>
                <div className="card-row">
                  <strong style={{ color: RARITY[card.rarity].color }}>{card.name}{c.plus ? ' +' : ''}</strong>
                  <span className="muted" style={{ fontSize: 13 }}>{CARD_TYPE[card.type]}</span>
                </div>
                <span className="muted" style={{ fontSize: 14 }}>{card.text}</span>
              </div>
            )
          })}
        </div>
      </section>

      <button className="btn-ghost" onClick={() => setConfirm(true)}>Run abbrechen</button>
      <Sheet open={confirm} title="Run abbrechen?" onClose={() => setConfirm(false)}>
        <p className="muted" style={{ margin: 0 }}>
          Deine Workouts, Rekorde, XP und Truhen bleiben. Deck und Relikte dieses Runs sind weg, und es gibt keine Abschluss-Truhe.
        </p>
        <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => setConfirm(false)}>Weitermachen</button>
        <button className="btn-ghost" onClick={() => void abandonRun(db, run.id!, today)}>Run abbrechen</button>
      </Sheet>
    </>
  )
}

function PastRun({ r, latest }: { r: RunRecord; latest: boolean }) {
  const nav = useNavigate()
  const x = r.result!
  return (
    <div className="card run-list" style={{ gap: 4 }}>
      <div className="card-row">
        <span className="eyebrow">{day(r.startDay)} bis {day(r.endedDay!)}</span>
        <span className="muted">{getExercise(r.bossExerciseId).name}</span>
      </div>
      <strong>{OUTCOME[x.outcome]}</strong>
      <span className="muted" style={{ fontSize: 14 }}>
        {x.workouts} {x.workouts === 1 ? 'Einheit' : 'Einheiten'} · {x.cards} {x.cards === 1 ? 'Karte' : 'Karten'} erfüllt · {x.combos} {x.combos === 1 ? 'Kombo' : 'Kombos'}
        {x.outcome !== 'none' ? ` · ${Math.round((x.bossScore / r.startBest) * 100)}\u00a0% deiner alten Bestleistung` : ''}
      </span>
      {x.unlocked.length > 0 && (
        <span style={{ fontSize: 14, color: 'var(--lime)' }}>Neue Karten im Spiel: {x.unlocked.map((id) => CARD_BY_ID[id]?.name).filter(Boolean).join(', ')}</span>
      )}
      {latest && x.workouts >= RUN.minWorkouts && (
        <button className="btn-ghost small" style={{ marginTop: 8 }} onClick={() => nav('/truhen')}>Zu den Truhen</button>
      )}
    </div>
  )
}

export function RunPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const today = useToday()
  useEffect(() => {
    void tickRun(db, today)
  }, [today])
  const v = useRun(today)
  const past = usePastRuns()
  if (v === undefined || !past) return null
  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">5-Wochen-Block</div>
          <h1>Run</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>
      {!v && past[0] && <PastRun r={past[0]} latest />}
      {v ? <ActiveRun key={v.run.id} v={v} s={s} today={today} /> : <StartRun s={s} today={today} />}
      {past.length > (v ? 0 : 1) && (
        <section className="section">
          <h2>Frühere Runs</h2>
          <div className="run-list">{(v ? past : past.slice(1)).map((r) => <PastRun key={r.id} r={r} latest={false} />)}</div>
        </section>
      )}
    </div>
  )
}
