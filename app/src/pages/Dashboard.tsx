import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { ALMOST_THERE, BACKUP_REMINDER_DAYS, STATS, type StatId } from '../config/balance'
import { backupDue } from '../db/backup'
import { db } from '../db/db'
import { useMetrics, useQuestSnapshot, useStatPoints } from '../db/history'
import { useActiveWorkout, useStreak, useToday, useWorkoutCount } from '../db/workouts'
import { downloadBackup } from '../ui/DataSection'
import type { Profile, Settings } from '../db/types'
import { almostThere } from '../game/achievements'
import { levelFromXp, nextRank, rankForLevel } from '../game/level'
import { useLiveQuery } from 'dexie-react-hooks'
import { useSeason } from '../db/seasons'
import { useSpins } from '../db/engagement'
import { journeyAt } from '../game/journey'
import { useRewardState } from '../db/settings'
import { periodOf, previousPeriod } from '../game/review'
import { activeEmblem, currentTitle, featureLevel, featureOpen } from '../game/rewards'
import { dayNumber } from '../lib/date'
import { REVIEW_NAME, periodLabel } from '../lib/reviewText'
import { Emblem } from '../ui/Emblem'
import { plannedSessionFor } from '../game/plan'
import { STAT_IDS, statValue } from '../game/stats'
import { fmt, fmtInt, formatVolume } from '../lib/format'
import { DELOAD, SEASON } from '../config/balance'
import { snoozeDeload, useDeload } from '../db/insights'
import { fmtQuestValue } from '../lib/questText'
import { QuestRow } from '../ui/QuestRow'
import { FlameIcon, Ring } from '../ui/Ring'

function GearIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" />
    </svg>
  )
}

const rise = (i: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.06, duration: 0.35 },
})

const STAT_COLOR: Record<StatId, string> = {
  kraft: 'var(--lime)', ausdauer: 'var(--cyan)', beweglichkeit: 'var(--violet)', disziplin: 'var(--orange)',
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
  const ach = useMetrics()
  const streakDays = streak?.days ?? 0
  const streakText = `${streakDays} ${streakDays === 1 ? 'Tag' : 'Tage'}`
  const lv = levelFromXp(profile.xp)
  const rank = rankForLevel(lv.level)
  const next = nextRank(lv.level)
  const today = plannedSessionFor(new Date(), s)

  const daily = snap?.quests.find((q) => q.kind === 'daily')
  const longTerm = snap?.quests.filter((q) => q.kind !== 'daily') ?? []
  const boss = snap?.boss
  const close = ach ? almostThere(ach.metrics, ach.unlocked) : null
  const unlockedCount = ach?.unlocked.size ?? 0
  const rewards = useRewardState(profile)
  const titleText = currentTitle(profile.title, lv.level, rewards)
  const emblem = activeEmblem(profile.emblem, rewards)
  const season = useSeason(dayNo)
  const seasonOpen = featureOpen('seasons', lv.level, profile.prestige)
  const review = useFreshReview(dayNo, profile, lv.level)
  const spinsOpen = useSpins()?.open ?? 0
  const journey = journeyAt(lv.level, profile.prestige)

  return (
    <div className="app">
      <motion.header className="header" {...rise(0)}>
        <div>
          <div className="eyebrow" style={{ color: rank.color }}>{profile.prestige ? `Prestige ${profile.prestige} · ` : ''}Level {lv.level}</div>
          <h1>{titleText}</h1>
        </div>
        <div className="header-right">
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
          <button className="icon-btn" aria-label="Einstellungen" onClick={() => nav('/einstellungen')}>
            <GearIcon />
          </button>
        </div>
      </motion.header>

      <motion.section className="card xp-card" {...rise(1)} aria-label="Level-Fortschritt">
        <Ring progress={lv.progress} color={rank.color} fontSize={44}>
          <span className="ring-level">
            <Emblem path={emblem.path} size={22} color={rank.color} />
            {lv.level}
          </span>
        </Ring>
        <div className="xp-info">
          <span className="eyebrow">XP</span>
          <span className="xp-value">
            {lv.isMax ? fmtInt(profile.xp) : `${fmtInt(lv.xpInto)} / ${fmtInt(lv.xpNeeded)}`}
          </span>
          <span className={!lv.isMax && lv.progress >= ALMOST_THERE ? 'almost' : 'muted'}>
            {lv.isMax ? 'Maximales Level erreicht' : `${lv.progress >= ALMOST_THERE ? 'Fast geschafft: noch' : 'Noch'} ${fmtInt(lv.xpRemaining)} XP bis Level ${lv.level + 1}`}
          </span>
          {next && <span className="next-title">Nächster Titel: {next.title}</span>}
        </div>
      </motion.section>

      {lv.isMax && (
        <motion.button className="card link-card" {...rise(2)} onClick={() => nav('/belohnungen')}>
          <span>
            <strong>Prestige ist bereit</strong>
            <div className="muted" style={{ fontSize: 13 }}>Freiwilliger Neustart mit dauerhaftem Bonus</div>
          </span>
          <span aria-hidden="true">›</span>
        </motion.button>
      )}

      {review && (
        <motion.button className="card link-card review-note" {...rise(2)} onClick={() => nav(`/rueckblick/${review.kind}/${review.start}`)}>
          <span>
            <strong>Dein {REVIEW_NAME[review.kind]} ist da</strong>
            <div className="muted" style={{ fontSize: 13 }}>{periodLabel(review)}</div>
          </span>
          <span className="reward">Ansehen</span>
        </motion.button>
      )}

      {!!streak?.toCatchUp && (
        <motion.section className="card" {...rise(2)}>
          <strong>
            {streak.toCatchUp === 1 ? 'Eine Einheit' : `${streak.toCatchUp} Einheiten`} bis Sonntag nachholbar
          </strong>
          <div className="muted" style={{ fontSize: 14 }}>
            Kein Stress: Du hast {streak.freezes} {streak.freezes === 1 ? 'Freeze' : 'Freezes'}. Sie springen automatisch ein.
          </div>
        </motion.section>
      )}

      {deload?.suggest && (
        <motion.section className="card deload" {...rise(2)} role="status">
          <strong>Zeit für eine leichte Woche?</strong>
          <div className="muted" style={{ fontSize: 14, margin: '4px 0 10px' }}>
            {deload.reasons.join(' · ')}. Probier diese Woche etwa {Math.round(DELOAD.suggestedLoad * 100)} % deiner üblichen Gewichte.
            Deine Streak und Quests laufen ganz normal weiter, du trainierst nur leichter.
          </div>
          <button className="btn-ghost small" onClick={() => void snoozeDeload(db, dayNo)}>Später erinnern</button>
        </motion.section>
      )}

      <motion.section className="card" {...rise(2)}>
        <div className="card-row">
          <span className="eyebrow">Tages-Quest</span>
          {daily && <span className="reward">{daily.done ? 'Erledigt' : `+${daily.reward} XP`}</span>}
        </div>
        {daily ? (
          <>
            <div className="quest-title">{daily.title.replace('{target}', fmtQuestValue(daily.unit, daily.target, s))}</div>
            <div className="bar quest" role="progressbar" aria-valuenow={Math.round(Math.min(1, daily.progress / daily.target) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Quest-Fortschritt">
              <motion.div initial={{ width: 0 }} animate={{ width: `${Math.min(1, daily.progress / daily.target) * 100}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
            </div>
            <div className="muted" style={{ marginTop: 10 }}>
              {today.isTrainingDay ? `Heute dran: ${today.session}` : 'Heute freies Training'}
              {daily.unit === 'volume' && ` · ${formatVolume(daily.progress, s.weightUnit)} geschafft`}
            </div>
          </>
        ) : (
          <>
            <div className="quest-title">Ruhetag</div>
            <div className="muted">Erholung gehört zum Plan. Deine Streak ist sicher.</div>
          </>
        )}
      </motion.section>

      {longTerm.length > 0 && (
        <motion.section className="card quests" {...rise(3)}>
          <span className="eyebrow">Wochen- und Monatsziele</span>
          {longTerm.map((q) => (
            <QuestRow key={q.id} q={q} s={s} reward={q.id.startsWith('weekly-load:') ? `+${q.reward} XP + Dreh` : undefined} />
          ))}
        </motion.section>
      )}

      {boss && (
        <motion.section className="card boss" {...rise(3)}>
          <div className="card-row">
            <span className="eyebrow" style={{ color: 'var(--pink)' }}>Monats-Boss</span>
            <span className="muted">{boss.daysLeft === 0 ? 'Letzter Tag' : `${boss.daysLeft} Tage übrig`}</span>
          </div>
          <div className="quest-title">{boss.name}</div>
          <div className="bar boss" role="progressbar" aria-valuenow={boss.hpPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Boss-HP">
            <motion.div initial={{ width: '100%' }} animate={{ width: `${boss.hpPercent}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} />
          </div>
          <div className="muted" style={{ marginTop: 10 }}>
            {boss.defeated
              ? `Besiegt! +${boss.reward} XP`
              : `Boss-HP: ${boss.hpPercent} % · ${formatVolume(boss.dealt, s.weightUnit)} von ${formatVolume(boss.hp, s.weightUnit)} geschafft`}
          </div>
        </motion.section>
      )}

      {season && seasonOpen && (
        <motion.button
          className="card season-card season-link"
          style={{ '--season': season.info.def.color } as React.CSSProperties}
          {...rise(3)}
          onClick={() => nav('/saison')}
        >
          <span className="card-row">
            <span className="eyebrow" style={{ color: 'var(--season)' }}>{season.info.name}</span>
            <span className="muted" style={{ whiteSpace: 'nowrap' }}>Woche {season.info.week} von {SEASON.weeks}</span>
          </span>
          <span className="quest-title">Saison-Boss: {season.info.def.boss}</span>
          <span className="bar season" role="progressbar" aria-valuenow={season.hpPercent} aria-valuemin={0} aria-valuemax={100} aria-label="HP des Saison-Bosses">
            <motion.div initial={{ width: '100%' }} animate={{ width: `${season.hpPercent}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} />
          </span>
          <span className="muted" style={{ marginTop: 10 }}>
            {season.defeated ? 'Besiegt! Saison ansehen' : `Boss-HP: ${season.hpPercent} % · Quests und Belohnungen ansehen`}
          </span>
        </motion.button>
      )}

      <motion.section className="stats" {...rise(4)} aria-label="Stats">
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

      <motion.div className="tiles" {...rise(5)}>
        <button className="card tile" onClick={() => nav('/fortschritt')}>
          <strong>Fortschritt</strong>
          <span className="muted" style={{ fontSize: 13 }}>Diagramme je Woche und Übung</span>
        </button>
        <button className="card tile" onClick={() => nav('/uebungen')}>
          <strong>Übungen und Pläne</strong>
          <span className="muted" style={{ fontSize: 13 }}>Bibliothek, Übungen tauschen</span>
        </button>
        <button className="card tile" onClick={() => nav('/erfolge')}>
          <strong>Abzeichen und Ränge</strong>
          <span className={close ? 'almost' : 'muted'} style={{ fontSize: 13 }}>
            {close
              ? `Fast: ${close.def.name} (${fmtInt(Math.floor(close.share * close.def.threshold))}/${fmtInt(close.def.threshold)})`
              : `${unlockedCount} freigeschaltet`}
          </span>
        </button>
        <button className="card tile" onClick={() => nav('/belohnungen')}>
          <strong>Belohnungen</strong>
          <span className="muted" style={{ fontSize: 13 }}>Farben, Embleme, Titel</span>
        </button>
        <button className="card tile tile-wheel" onClick={() => nav('/gluecksrad')}>
          <strong>Glücksrad</strong>
          <span className={spinsOpen > 0 ? 'almost' : 'muted'} style={{ fontSize: 13 }}>
            {spinsOpen > 0 ? `${spinsOpen} ${spinsOpen === 1 ? 'Dreh wartet' : 'Drehs warten'}` : 'Drehs durch Plan und Ziele'}
          </span>
        </button>
        <button className="card tile" onClick={() => nav('/ziele')}>
          <strong>Ziele</strong>
          <span className="muted" style={{ fontSize: 13 }}>Gewichte mit Etappen</span>
        </button>
        <button className="card tile" onClick={() => nav('/meisterschaft')}>
          <strong>Meisterschaft</strong>
          <span className="muted" style={{ fontSize: 13 }}>Jede Übung hat Stufen</span>
        </button>
        <button className="card tile" onClick={() => nav('/held')}>
          <strong>Held</strong>
          <span className="muted" style={{ fontSize: 13 }}>Ausrüstung und Talente</span>
        </button>
        <button className="card tile" onClick={() => nav('/reise')}>
          <strong>Reise</strong>
          <span className="muted" style={{ fontSize: 13 }}>{journey.region.name}</span>
        </button>
        <button className="card tile" onClick={() => nav('/rueckblick')}>
          <strong>Rückblicke</strong>
          <span className="muted" style={{ fontSize: 13 }}>Woche, Monat, Jahr</span>
        </button>
        {!seasonOpen && (
          <div className="card tile" style={{ opacity: 0.75 }}>
            <strong>Saison</strong>
            <span className="muted" style={{ fontSize: 13 }}>Startet ab Level {featureLevel('seasons')}</span>
          </div>
        )}
      </motion.div>

      {backupDue(s.lastBackupAt, workoutCount > 0, BACKUP_REMINDER_DAYS) && (
        <motion.section className="card backup-note" {...rise(5)} role="status">
          <div>
            <strong>Zeit für ein Backup</strong>
            <div className="muted" style={{ fontSize: 14 }}>Deine Daten liegen nur auf diesem Gerät.</div>
          </div>
          <button className="btn-ghost small" onClick={() => void downloadBackup()}>Sichern</button>
        </motion.section>
      )}

      <div className="footer-actions">
        <button className="btn-primary" onClick={() => nav('/workout')}>
          {active ? 'Workout fortsetzen' : 'Workout starten'}
        </button>
      </div>
    </div>
  )
}
