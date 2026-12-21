import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { ALMOST_THERE, BACKUP_REMINDER_DAYS, BOSS_START, QUEST_START, perSessionScale, weeklyScale } from '../config/balance'
import { backupDue } from '../db/backup'
import { useActiveWorkout, useStreak, useWorkoutCount } from '../db/workouts'
import { downloadBackup } from '../ui/DataSection'
import type { Profile, Settings } from '../db/types'
import { levelFromXp, nextRank, titleForLevel } from '../game/level'
import { plannedSessionFor } from '../game/plan'
import { daysLeftInMonth, fmt, fmtInt, formatDistance, formatVolume } from '../lib/format'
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

export function Dashboard({ settings: s, profile }: { settings: Settings; profile: Profile }) {
  const nav = useNavigate()
  const active = useActiveWorkout()
  const workoutCount = useWorkoutCount()
  const streak = useStreak()
  const streakDays = streak?.days ?? 0
  const streakText = `${streakDays} ${streakDays === 1 ? 'Tag' : 'Tage'}`
  const lv = levelFromXp(profile.xp)
  const next = nextRank(lv.level)
  const today = plannedSessionFor(new Date(), s)
  const scale = weeklyScale(s.trainingDays.length)

  const isRun = today.session === 'Lauf'
  const bossGoalKg = BOSS_START.monthlyVolumeKg * scale

  return (
    <div className="app">
      <motion.header className="header" {...rise(0)}>
        <div>
          <div className="eyebrow">Level {lv.level}</div>
          <h1>{titleForLevel(lv.level)}</h1>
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
        <Ring progress={lv.progress}>{lv.level}</Ring>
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

      <motion.section className="card" {...rise(2)}>
        <div className="card-row">
          <span className="eyebrow">Tages-Quest</span>
          {today.isTrainingDay && <span className="reward">+{Math.round(QUEST_START.dailyRewardXp * perSessionScale(s.trainingDays.length))} XP</span>}
        </div>
        {today.isTrainingDay ? (
          <>
            <div className="quest-title">
              {isRun
                ? `Lauf ${formatDistance(QUEST_START.dailyRunKm, s.distanceUnit)}`
                : `Heb heute ${formatVolume(QUEST_START.dailyVolumeKg, s.weightUnit)}`}
            </div>
            <div className="bar quest" role="progressbar" aria-valuenow={0} aria-valuemin={0} aria-valuemax={100} aria-label="Quest-Fortschritt">
              <div style={{ width: '0%' }} />
            </div>
            <div className="muted" style={{ marginTop: 10 }}>
              Heute dran: {today.session}
            </div>
          </>
        ) : (
          <>
            <div className="quest-title">Ruhetag</div>
            <div className="muted">Erholung gehört zum Plan. Deine Streak ist sicher.</div>
          </>
        )}
      </motion.section>

      <motion.section className="card boss" {...rise(3)}>
        <div className="card-row">
          <span className="eyebrow" style={{ color: 'var(--pink)' }}>Monats-Boss</span>
          <span className="muted">{daysLeftInMonth()} Tage übrig</span>
        </div>
        <div className="quest-title">{BOSS_START.name}</div>
        <div className="bar boss" role="progressbar" aria-valuenow={100} aria-valuemin={0} aria-valuemax={100} aria-label="Boss-HP">
          <div style={{ width: '100%' }} />
        </div>
        <div className="muted" style={{ marginTop: 10 }}>
          Boss-HP: 100 % · Ziel {s.weightUnit === 'kg' ? `${fmt(bossGoalKg / 1000)} t` : formatVolume(bossGoalKg, s.weightUnit)} im Monat
        </div>
      </motion.section>

      <motion.section className="stats" {...rise(4)} aria-label="Stats">
        {[
          ['Kraft', 'Kraft', 'var(--lime)'],
          ['Ausd.', 'Ausdauer', 'var(--cyan)'],
          ['Beweg.', 'Beweglichkeit', 'var(--violet)'],
          ['Disz.', 'Disziplin', 'var(--orange)'],
        ].map(([short, long, color]) => (
          <div className="stat" key={long} aria-label={`${long}: 0`}>
            <span className="eyebrow" aria-hidden="true">{short}</span>
            <span className="num" style={{ color }}>0</span>
          </div>
        ))}
      </motion.section>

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
