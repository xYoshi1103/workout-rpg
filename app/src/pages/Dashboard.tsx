import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { RUN } from '../config/run'
import { getExercise } from '../config/exercises'
import { bossHp } from '../game/run'
import { BACKUP_REMINDER_DAYS, DELOAD, SEASON, STATS, type StatId } from '../config/balance'
import { backupDue } from '../db/backup'
import { db } from '../db/db'
import { useChests } from '../db/engagement'
import { useQuestSnapshot, useStatPoints } from '../db/history'
import { endDeload, snoozeDeload, startDeload, useDeload, useDeloadWeek } from '../db/insights'
import { tickRun, useRun } from '../db/run'
import { useSeason } from '../db/seasons'
import { useRewardState } from '../db/settings'
import { useActiveWorkout, useStreak, useToday, useWorkoutCount } from '../db/workouts'
import type { Profile, Settings } from '../db/types'
import { levelFromXp, nextRank, rankForLevel } from '../game/level'
import { plannedSessionFor } from '../game/plan'
import type { Quest } from '../game/quests'
import { periodOf, previousPeriod } from '../game/review'
import { activeEmblem, currentTitle, featureOpen } from '../game/rewards'
import { STAT_IDS, statValue } from '../game/stats'
import { dayNumber } from '../lib/date'
import { fmt, fmtInt, formatVolume } from '../lib/format'
import { fmtQuestProgress, fmtQuestValue, questTitle } from '../lib/questText'
import { REVIEW_NAME, periodLabel } from '../lib/reviewText'
import { downloadBackup } from '../ui/DataSection'
import { Emblem } from '../ui/Emblem'
import { FlameIcon, Ring } from '../ui/Ring'

const rise = (i: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.06, duration: 0.35 },
})

const STAT_COLOR: Record<StatId, string> = {
  kraft: 'var(--lime)', ausdauer: 'var(--cyan)', beweglichkeit: 'var(--violet)', disziplin: 'var(--orange)',
}

/** Kurzname für die kleinen Ringe der Woche. */
function ringLabel(q: Quest): string {
  if (q.id.startsWith('weekly-load:')) return 'Mini-Boss'
  if (q.kind === 'weekly') return 'Plan'
  if (q.kind === 'monthly') return 'Monat'
  return 'Ziel'
}

/** Neuester abgeschlossener Rückblick, der noch nicht angesehen wurde. Der Monat geht vor. */
function useFreshReview(today: number, profile: Profile, level: number) {
  return useLiveQuery(async () => {
    const days = (await db.workouts.toArray()).filter((w) => w.counted).map((w) => dayNumber(w.startedAt))
    const options = [
      { kind: 'month' as const, feature: 'monthly-review' as const, seen: profile.seenMonth },
      { kind: 'week' as const, feature: 'weekly-review' as const, seen: profile.seenWeek },
    ]
    for (const o of options) {
      const p = previousPeriod(periodOf(o.kind, today))
      if (!featureOpen(o.feature, level, profile.prestige) || (o.seen ?? 0) >= p.start) continue
      if (days.some((d) => d >= p.start && d < p.end)) return p
    }
    return null
  }, [today, level, profile.prestige, profile.seenMonth, profile.seenWeek])
}

export function Dashboard({ settings: s, profile }: { settings: Settings; profile: Profile }) {
  const nav = useNavigate()
  const active = useActiveWorkout()
  const workoutCount = useWorkoutCount()
  const streak = useStreak()
  const dayNo = useToday()
  const snap = useQuestSnapshot(dayNo)
  const stats = useStatPoints()
  const deload = useDeload(dayNo)
  const lightWeek = useDeloadWeek(dayNo)
  const streakDays = streak?.days ?? 0
  const streakText = `${streakDays} ${streakDays === 1 ? 'Tag' : 'Tage'}`
  const lv = levelFromXp(profile.xp)
  const rank = rankForLevel(lv.level)
  const next = nextRank(lv.level)
  const today = plannedSessionFor(new Date(), s)

  const daily = snap?.quests.find((q) => q.kind === 'daily')
  const longTerm = snap?.quests.filter((q) => q.kind !== 'daily') ?? []
  const boss = snap?.boss
  const rewards = useRewardState(profile)
  const titleText = currentTitle(profile.title, lv.level, rewards)
  const emblem = activeEmblem(profile.emblem, rewards)
  const season = useSeason(dayNo)
  const seasonOpen = featureOpen('seasons', lv.level, profile.prestige)
  const review = useFreshReview(dayNo, profile, lv.level)
  const run = useRun(dayNo)
  useEffect(() => {
    void tickRun(db, dayNo) // neuer Tag: abgelaufenen Run abrechnen, neues Relikt anbieten
  }, [dayNo])
  const chestsOpen = useChests()?.waiting.length ?? 0
  const dailyShare = daily ? Math.min(1, daily.target > 0 ? daily.progress / daily.target : 0) : 0

  /** Nur ein Hinweis auf einmal, der wichtigste zuerst. */
  const notice = lv.isMax ? (
    <button className="notice violet" onClick={() => nav('/belohnungen')}>
      <span><strong>Prestige ist bereit</strong><small>Freiwilliger Neustart mit dauerhaftem Bonus</small></span>
      <span aria-hidden="true">›</span>
    </button>
  ) : review ? (
    <button className="notice violet" onClick={() => nav(`/rueckblick/${review.kind}/${review.start}`)}>
      <span><strong>Dein {REVIEW_NAME[review.kind]} ist da</strong><small>{periodLabel(review)}</small></span>
      <span className="reward">Ansehen</span>
    </button>
  ) : lightWeek ? (
    <div className="notice cyan" role="status">
      <span>
        <strong>Leichte Woche läuft</strong>
        <small>Noch {lightWeek.left} {lightWeek.left === 1 ? 'Tag' : 'Tage'}. Im Training siehst du Vorschläge mit etwa {Math.round(DELOAD.suggestedLoad * 100)} % deiner Gewichte. Streak und Quests laufen normal weiter.</small>
      </span>
      <button className="btn-ghost small" onClick={() => void endDeload(db, dayNo)}>Beenden</button>
    </div>
  ) : deload?.suggest ? (
    <div className="notice orange" role="status">
      <span>
        <strong>Zeit für eine leichte Woche?</strong>
        <small>{deload.reasons.join(' · ')}. Mit etwa {Math.round(DELOAD.suggestedLoad * 100)} % deiner Gewichte erholt sich der Körper und kommt stärker zurück. Streak und Quests laufen normal weiter.</small>
      </span>
      <span className="notice-actions">
        <button className="btn-ghost small" onClick={() => void startDeload(db, dayNo)}>Starten</button>
        <button className="btn-ghost small" onClick={() => void snoozeDeload(db, dayNo)}>Später</button>
      </span>
    </div>
  ) : streak?.toCatchUp ? (
    <div className="notice">
      <span>
        <strong>{streak.toCatchUp === 1 ? 'Eine Einheit' : `${streak.toCatchUp} Einheiten`} bis Sonntag nachholbar</strong>
        <small>Kein Stress: {streak.freezes} {streak.freezes === 1 ? 'Freeze springt' : 'Freezes springen'} automatisch ein.</small>
      </span>
    </div>
  ) : backupDue(s.lastBackupAt, workoutCount > 0, BACKUP_REMINDER_DAYS) ? (
    <div className="notice orange" role="status">
      <span><strong>Zeit für ein Backup</strong><small>Deine Daten liegen nur auf diesem Gerät.</small></span>
      <button className="btn-ghost small" onClick={() => void downloadBackup()}>Sichern</button>
    </div>
  ) : null

  return (
    <div className="app today-page">
      <motion.section
        className="stage"
        style={{ '--region': rank.color, '--rank': rank.color } as React.CSSProperties}
        {...rise(0)}
        aria-label="Level-Fortschritt"
      >
        <div className="stage-top">
          <div className="streak" aria-label={`Streak: ${streakText}`}>
            <motion.span
              className="flame"
              animate={streakDays > 0 ? { scale: [1, 1.15, 1] } : undefined}
              transition={{ repeat: Infinity, duration: 1.8 }}
            >
              <FlameIcon />
            </motion.span>
            {streakText}
          </div>
          {chestsOpen > 0 && (
            <button className="spin-pill chest" onClick={() => nav('/truhen')}>
              {chestsOpen === 1 ? 'Truhe wartet' : `${chestsOpen} Truhen warten`}
            </button>
          )}
        </div>

        <div className="stage-ring">
          <Ring progress={lv.progress} size={196} stroke={12} color={rank.color} fontSize={54}>
            <span className="ring-level">
              <Emblem path={emblem.path} size={26} color={rank.color} />
              {lv.level}
            </span>
          </Ring>
        </div>

        <div className="stage-title">
          <div className="eyebrow" style={{ color: rank.color }}>
            {profile.prestige ? `Prestige ${profile.prestige} · ` : ''}Level {lv.level}
          </div>
          <h1>{titleText}</h1>
          <div className="stage-xp">
            <span className="num">{lv.isMax ? fmtInt(profile.xp) : `${fmtInt(lv.xpInto)} / ${fmtInt(lv.xpNeeded)}`} XP</span>
            <span className="muted">
              {lv.isMax ? 'Maximales Level erreicht' : `Noch ${fmtInt(lv.xpRemaining)} bis Level ${lv.level + 1}${next ? ` · dann ${next.title}` : ''}`}
            </span>
          </div>
        </div>
      </motion.section>

      {notice && <motion.div {...rise(1)}>{notice}</motion.div>}

      <motion.section className="card today-card" {...rise(2)}>
        <div className="card-row">
          <span className="eyebrow">{today.isTrainingDay ? `Heute · ${today.session}` : 'Heute · Ruhetag'}</span>
          {daily && <span className="reward">{daily.done ? 'Erledigt' : `+${daily.reward} XP`}</span>}
        </div>
        {daily ? (
          <>
            <div className="quest-title">{questTitle(daily, s)}</div>
            <div className="bar quest" role="progressbar" aria-valuenow={Math.round(dailyShare * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Quest-Fortschritt">
              <motion.div initial={{ width: 0 }} animate={{ width: `${dailyShare * 100}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
            </div>
            <div className="muted">
              {daily.unit === 'volume' ? `${formatVolume(daily.progress, s.weightUnit)} geschafft` : `${fmtQuestProgress(daily.unit, daily.progress, s)} von ${fmtQuestValue(daily.unit, daily.target, s)}`}
            </div>
          </>
        ) : (
          <>
            <div className="quest-title">Erholung gehört zum Plan</div>
            <div className="muted">Deine Streak ist sicher.</div>
          </>
        )}
        <button className="btn-primary" onClick={() => nav('/workout')}>
          {active ? 'Workout fortsetzen' : 'Workout starten'}
        </button>
      </motion.section>

      {longTerm.length > 0 && (
        <motion.section className="week-rings" aria-label="Wochen- und Monatsziele" {...rise(3)}>
          {longTerm.map((q) => {
            const share = Math.min(1, q.target > 0 ? q.progress / q.target : 0)
            return (
              <div key={q.id} className={`mini-ring ${q.done ? 'done' : ''}`} role="group" aria-label={`${questTitle(q, s)}: ${fmtQuestProgress(q.unit, q.progress, s)} von ${fmtQuestValue(q.unit, q.target, s)}`}>
                <Ring progress={share} size={68} stroke={7} color={q.done ? 'var(--lime)' : 'var(--cyan)'} fontSize={15}>
                  {q.done ? '✓' : `${Math.round(share * 100)}%`}
                </Ring>
                <strong>{ringLabel(q)}</strong>
                <span className="muted">{fmtQuestProgress(q.unit, q.progress, s)} / {fmtQuestValue(q.unit, q.target, s)}</span>
              </div>
            )
          })}
        </motion.section>
      )}

      {(run || boss || (season && seasonOpen)) && (
        <motion.section className="card bosses" {...rise(4)}>
          {run && (
            <button className="boss-row" onClick={() => nav('/run')}>
              <span className="card-row">
                <span className="eyebrow" style={{ color: 'var(--violet)' }}>Run · Woche {run.moment.week} von {RUN.weeks.length} · {run.moment.name}</span>
                <span aria-hidden="true">›</span>
              </span>
              <span className="boss-name">{run.moment.phase === 'boss' ? `Boss: ${getExercise(run.run.bossExerciseId).name}` : `Noch ${RUN.weeks.length - run.moment.week} ${RUN.weeks.length - run.moment.week === 1 ? 'Woche' : 'Wochen'} bis zum Boss`}</span>
              {run.moment.phase === 'boss' && (
                <span className="bar boss slim" style={{ display: 'block' }} role="progressbar" aria-valuenow={bossHp(run.score, run.run.startBest)} aria-valuemin={0} aria-valuemax={100} aria-label="Lebenspunkte des Run-Bosses">
                  <motion.div initial={false} animate={{ width: `${bossHp(run.score, run.run.startBest)}%` }} />
                </span>
              )}
              <span className="muted" style={{ fontSize: 13, color: run.pending ? 'var(--lime)' : undefined }}>
                {run.canFinish ? 'Boss herausgefordert, du kannst den Run abschließen' : run.pending ? 'Eine Auswahl für dein Deck wartet' : run.moment.text}
              </span>
            </button>
          )}
          {season && seasonOpen && (
            <button className="boss-row" style={{ '--season': season.info.def.color } as React.CSSProperties} onClick={() => nav('/saison')}>
              <span className="card-row">
                <span className="eyebrow" style={{ color: 'var(--season)' }}>{season.info.name} · Woche {season.info.week} von {SEASON.weeks}</span>
                <span aria-hidden="true">›</span>
              </span>
              <span className="boss-name">{season.info.def.boss}</span>
              <span className="bar season slim" role="progressbar" aria-valuenow={season.hpPercent} aria-valuemin={0} aria-valuemax={100} aria-label="HP des Saison-Bosses">
                <motion.div initial={{ width: '100%' }} animate={{ width: `${season.hpPercent}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} />
              </span>
            </button>
          )}
          {boss && (
            <div className="boss-row">
              <span className="card-row">
                <span className="eyebrow" style={{ color: 'var(--pink)' }}>Monats-Boss</span>
                <span className="muted" style={{ fontSize: 13 }}>{boss.daysLeft === 0 ? 'Letzter Tag' : `${boss.daysLeft} Tage übrig`}</span>
              </span>
              <span className="boss-name">{boss.name}</span>
              <div className="bar boss slim" role="progressbar" aria-valuenow={boss.hpPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Boss-HP">
                <motion.div initial={{ width: '100%' }} animate={{ width: `${boss.hpPercent}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} />
              </div>
              <span className="muted" style={{ fontSize: 13 }}>
                {boss.defeated ? `Besiegt! +${boss.reward} XP` : `${boss.hpPercent} % HP · ${formatVolume(boss.dealt, s.weightUnit)} von ${formatVolume(boss.hp, s.weightUnit)}`}
              </span>
            </div>
          )}
        </motion.section>
      )}

      <motion.section className="stats" {...rise(5)} aria-label="Stats">
        {STAT_IDS.map((id) => {
          const v = stats ? statValue(id, stats[id]) : 0
          return (
            <div className="stat" key={id} aria-label={`${STATS[id].label}: ${v}`}>
              <span className="eyebrow" aria-hidden="true">{STATS[id].short}</span>
              <span className="num" style={{ color: STAT_COLOR[id] }}>{fmt(v)}</span>
            </div>
          )
        })}
      </motion.section>
    </div>
  )
}
