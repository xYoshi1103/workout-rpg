import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { BACKUP_REMINDER_DAYS, DELOAD } from '../config/balance'
import { db } from '../db/db'
import { backupDue } from '../db/backup'
import { downloadBackup } from '../ui/DataSection'
import { useChests } from '../db/engagement'
import { useQuestSnapshot } from '../db/history'
import { endDeload, snoozeDeload, startDeload, useDeload, useDeloadWeek } from '../db/insights'
import { useStock } from '../db/mine'
import { formatMoney, fullMoney } from '../game/money'
import { CoinIcon } from '../ui/mine/Icons'
import { OreIcon } from '../ui/mine/OreIcon'
import { useSale } from '../ui/mine/useSale'
import { useRewardState } from '../db/settings'
import { useActiveWorkout, useStreak, useToday, useWorkoutCount } from '../db/workouts'
import type { Profile, Settings } from '../db/types'
import { levelFromXp, rankForLevel } from '../game/level'
import { bodyMap } from '../game/bodyMap'
import { plannedSessionFor } from '../game/plan'
import { periodOf, previousPeriod } from '../game/review'
import { activeEmblem, currentTitle, featureOpen } from '../game/rewards'
import { dayNumber, weekdayOf, weekStart } from '../lib/date'
import { WEEKDAYS_LONG, WEEKDAYS_SHORT } from '../config/defaults'
import { usePlans } from '../db/library'
import { BodyFigure } from '../ui/BodyFigure'
import { planSummary } from '../ui/PlanEditor'
import { fmtInt } from '../lib/format'
import { fmtQuestProgress, fmtQuestValue } from '../lib/questText'
import { REVIEW_NAME, periodLabel } from '../lib/reviewText'
import { Emblem } from '../ui/Emblem'
import { RankBadge } from '../ui/RankBadge'
import { FlameIcon } from '../ui/Ring'

const rise = (i: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.06, duration: 0.35 },
})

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
  const streak = useStreak()
  const dayNo = useToday()
  const snap = useQuestSnapshot(dayNo)
  const deload = useDeload(dayNo)
  const lightWeek = useDeloadWeek(dayNo)
  const streakDays = streak?.days ?? 0
  const streakText = `${streakDays} ${streakDays === 1 ? 'Tag' : 'Tage'}`
  const lv = levelFromXp(profile.xp)
  const today = plannedSessionFor(new Date(), s)

  const daily = snap?.quests.find((q) => q.kind === 'daily')
  const rewards = useRewardState(profile)
  const titleText = currentTitle(profile.title, lv.level, rewards)
  const emblem = activeEmblem(profile.emblem, rewards)
  const review = useFreshReview(dayNo, profile, lv.level)
  const stock = useStock(dayNo)
  const { sell, show } = useSale(s, dayNo)
  const chestsOpen = useChests()?.waiting.length ?? 0
  const trained = useLiveQuery(async () => {
    const from = weekStart(dayNo)
    const days = (await db.workouts.toArray()).filter((w) => w.counted).map((w) => dayNumber(w.startedAt))
    return new Set(days.filter((d) => d >= from && d < from + 7).map((d) => d - from))
  }, [dayNo])
  const plans = usePlans(s)
  const workoutCount = useWorkoutCount() ?? 0
  // Nie gesichert: erst fragen, wenn schon etwas zu verlieren ist
  const backup = backupDue(s.lastBackupAt, workoutCount >= (s.lastBackupAt ? 1 : 3), BACKUP_REMINDER_DAYS) && (profile.backupSnoozeDay ?? 0) <= dayNo
  const heroSession = active?.session ?? today.session
  const heroTitle = heroSession ?? 'Ruhetag'
  const heroItems = plans?.find((p) => p.session === heroSession)?.items ?? []
  const figure = bodyMap(heroItems.map((x) => x.id), (id) => heroItems.find((x) => x.id === id)?.sets ?? 1)
  const dailyShare = daily ? Math.min(1, daily.target > 0 ? daily.progress / daily.target : 0) : 0

  /** Nur ein Hinweis auf einmal, der wichtigste zuerst. */
  const notice = lv.isMax ? (
    <button className="notice violet" onClick={() => nav('/sammlung')}>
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
  ) : backup ? (
    <div className="notice cyan" role="status">
      <span>
        <strong>Sichere deine Daten</strong>
        <small>{s.lastBackupAt ? `Die letzte Sicherung ist über ${BACKUP_REMINDER_DAYS / 7} Wochen alt.` : 'Alles liegt nur auf diesem Handy.'} Die Datei landet in deinen Downloads.</small>
      </span>
      <span className="notice-actions">
        <button className="btn-ghost small" onClick={() => void downloadBackup()}>Sichern</button>
        <button className="btn-ghost small" onClick={() => void db.profile.update('main', { backupSnoozeDay: dayNo + 7 })}>Später</button>
      </span>
    </div>
  ) : streak?.toCatchUp ? (
    <div className="notice">
      <span>
        <strong>{streak.toCatchUp === 1 ? 'Eine Einheit' : `${streak.toCatchUp} Einheiten`} bis Sonntag nachholbar</strong>
        <small>Kein Stress: {streak.freezes} {streak.freezes === 1 ? 'Freeze springt' : 'Freezes springen'} automatisch ein.</small>
      </span>
    </div>
  ) : null

  return (
    <div className="app today-page">
      <motion.header className="today-head" {...rise(0)}>
        <button className="today-rank" onClick={() => nav('/belohnungen')} aria-label={`Level ${lv.level}, ${titleText}. Belohnungen ansehen`}>
          <RankBadge rank={rankForLevel(lv.level).index} size={66} />
          <span>
            <strong>{titleText}<Emblem path={emblem.path} size={16} color="var(--violet)" /></strong>
            <small className="num">{profile.prestige ? `Prestige ${profile.prestige} · ` : ''}{lv.isMax ? `Level ${lv.level} · ${fmtInt(profile.xp)} XP` : `Level ${lv.level} · noch ${fmtInt(lv.xpRemaining)} XP`}</small>
          </span>
        </button>
        <span className="today-streak" aria-label={`Streak: ${streakText}`}>
          <span className="flame"><FlameIcon size={18} /></span><b className="num">{streakDays}</b>{streakDays === 1 ? 'Tag' : 'Tage'}
        </span>
      </motion.header>

      <motion.div className="week-days" {...rise(0)} role="list" aria-label="Diese Woche">
        {WEEKDAYS_SHORT.map((name, k) => {
          const done = trained?.has(k)
          const planned = s.trainingDays.includes(k)
          const now = k === weekdayOf(dayNo)
          return (
            <span key={name} role="listitem" aria-label={`${WEEKDAYS_LONG[k]}: ${done ? 'trainiert' : planned ? 'Trainingstag' : 'frei'}`} className={`${done ? 'done' : planned ? 'plan' : 'free'} ${now ? 'now' : ''}`}>
              <i aria-hidden="true">{done ? '✓' : ''}</i>{name}
            </span>
          )
        })}
      </motion.div>

      <motion.section className={`hero ${heroSession ? '' : 'rest'}`} {...rise(1)} aria-label="Heute">
        <BodyFigure map={figure} />
        <div className="hero-top">
          <span className="muted">{active ? 'Läuft gerade' : 'Heute'}</span>
          <h1 className={heroTitle.length > 14 ? 'long' : heroTitle.length > 8 ? 'mid' : ''}>{heroTitle}</h1>
          <p>
            {!heroSession ? 'Erholung gehört zum Plan. Deine Streak ist sicher.'
              : heroItems.length ? planSummary(heroItems, s).split(' · ').map((x) => <span key={x} style={{ display: 'block' }}>{x}</span>) : 'Freies Training'}
          </p>
        </div>
        <div className="hero-bot">
          {daily && (
            <>
              <div className="hero-goal num">
                <span>{daily.done ? 'Tagesziel geschafft' : 'Tagesziel'}</span>
                <span className={daily.done ? 'reward' : 'muted'}>{daily.done ? `+${daily.reward} XP` : `${fmtQuestProgress(daily.unit, daily.progress, s)} von ${fmtQuestValue(daily.unit, daily.target, s)}`}</span>
              </div>
              <div className="bar quest" role="progressbar" aria-valuenow={Math.round(dailyShare * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Tagesziel">
                <motion.div initial={{ width: 0 }} animate={{ width: `${dailyShare * 100}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
              </div>
            </>
          )}
          <button className="btn-primary" onClick={() => nav('/workout')}>{active ? 'Workout fortsetzen' : 'Workout starten'}</button>
        </div>
      </motion.section>

      {stock && (
        <motion.section className="mine-banner" {...rise(2)} aria-label="Deine Mine">
          <svg className="rock" viewBox="0 0 336 104" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 0H336V20L300 27 262 17 215 29 168 19 118 30 66 18 0 27Z" />
            <path d="M0 27L66 18 118 30 168 19 215 29 262 17 300 27 336 20V60L290 70 236 58 180 73 120 60 54 72 0 61Z" />
            <path d="M0 61L54 72 120 60 180 73 236 58 290 70 336 60V104H0Z" />
          </svg>
          <button className="mine-open" onClick={() => nav('/mine')} aria-label={`Zur Mine, dein Geld: ${formatMoney(stock.mine.money)}`} />
          <span className="mine-cash num"><CoinIcon size={34} />{fullMoney(stock.mine.money)}</span>
          {String(fullMoney(stock.mine.money)).length < 12 && (
            <span className="mine-pile">{[...stock.lines].reverse().slice(0, 3).map((l) => <OreIcon key={l.ore.id} id={l.ore.id} size={58} />)}</span>
          )}
          <div className="mine-foot">
            {stock.value > 0 ? (
              <><span>Erz im Lager: <b className="num">{formatMoney(stock.value)}</b></span><button className="btn-ghost small gold" onClick={() => void sell()}>Verkaufen</button></>
            ) : <span className="muted">Dein Lager ist leer. Training bringt neues Erz.</span>}
          </div>
        </motion.section>
      )}

      {chestsOpen > 0 && (
        <button className="notice violet" onClick={() => nav('/truhen')}>
          <strong>{chestsOpen === 1 ? 'Eine Kiste wartet' : `${chestsOpen} Kisten warten`}</strong><span className="reward">Öffnen</span>
        </button>
      )}

      {notice && <motion.div {...rise(1)}>{notice}</motion.div>}

      {show}
    </div>
  )
}
