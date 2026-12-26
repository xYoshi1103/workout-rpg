import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { BACKUP_REMINDER_DAYS, DELOAD, SEASON, STATS, type StatId } from '../config/balance'
import { backupDue } from '../db/backup'
import { db } from '../db/db'
import { useChests } from '../db/engagement'
import { useQuestSnapshot, useStatPoints } from '../db/history'
import { endDeload, snoozeDeload, startDeload, useDeload, useDeloadWeek } from '../db/insights'
import { useStock } from '../db/mine'
import { formatMoney, fullMoney } from '../game/money'
import { CoinIcon } from '../ui/mine/Icons'
import { OreIcon } from '../ui/mine/OreIcon'
import { useSale } from '../ui/mine/useSale'
import { useSeason } from '../db/seasons'
import { useRewardState } from '../db/settings'
import { useActiveWorkout, useStreak, useToday, useWorkoutCount } from '../db/workouts'
import type { Profile, Settings } from '../db/types'
import { levelFromXp } from '../game/level'
import { bodyMap } from '../game/bodyMap'
import { plannedSessionFor } from '../game/plan'
import type { Quest } from '../game/quests'
import { periodOf, previousPeriod } from '../game/review'
import { activeEmblem, currentTitle, featureOpen } from '../game/rewards'
import { STAT_IDS, statValue } from '../game/stats'
import { dayNumber, weekdayOf, weekStart } from '../lib/date'
import { WEEKDAYS_LONG, WEEKDAYS_SHORT } from '../config/defaults'
import { usePlans } from '../db/library'
import { BodyFigure } from '../ui/BodyFigure'
import { planSummary } from '../ui/PlanEditor'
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
  const stock = useStock(dayNo)
  const { sell, show } = useSale(s, dayNo)
  const chestsOpen = useChests()?.waiting.length ?? 0
  const trained = useLiveQuery(async () => {
    const from = weekStart(dayNo)
    const days = (await db.workouts.toArray()).filter((w) => w.counted).map((w) => dayNumber(w.startedAt))
    return new Set(days.filter((d) => d >= from && d < from + 7).map((d) => d - from))
  }, [dayNo])
  const plans = usePlans(s)
  const heroSession = active?.session ?? today.session
  const heroTitle = heroSession ?? 'Ruhetag'
  const heroItems = plans?.find((p) => p.session === heroSession)?.items ?? []
  const figure = bodyMap(heroItems.map((x) => x.id), (id) => heroItems.find((x) => x.id === id)?.sets ?? 1)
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
  ) : null

  return (
    <div className="app today-page">
      <motion.header className="today-head" {...rise(0)}>
        <button className="today-rank" onClick={() => nav('/belohnungen')} aria-label={`Level ${lv.level}, ${titleText}. Belohnungen ansehen`}>
          <Ring progress={lv.progress} size={46} stroke={4} color="var(--violet)" fontSize={18}>{lv.level}</Ring>
          <span>
            <strong>{titleText}<Emblem path={emblem.path} size={16} color="var(--violet)" /></strong>
            <small className="num">{profile.prestige ? `Prestige ${profile.prestige} · ` : ''}{lv.isMax ? `${fmtInt(profile.xp)} XP, höchstes Level` : `Noch ${fmtInt(lv.xpRemaining)} XP bis Level ${lv.level + 1}`}</small>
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

      {(boss || (season && seasonOpen)) && (
        <motion.section className="card bosses" {...rise(4)}>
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

      {backupDue(s.lastBackupAt, workoutCount > 0, BACKUP_REMINDER_DAYS) && (
        <div className="notice orange" role="status">
          <span><strong>Zeit für ein Backup</strong><small>Deine Daten liegen nur auf diesem Gerät.</small></span>
          <button className="btn-ghost small" onClick={() => void downloadBackup()}>Sichern</button>
        </div>
      )}
      {show}
    </div>
  )
}
