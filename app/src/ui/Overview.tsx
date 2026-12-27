import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { SEASON, STATS, type StatId } from '../config/balance'
import { useQuestSnapshot, useStatPoints } from '../db/history'
import { useSeason } from '../db/seasons'
import { useToday } from '../db/workouts'
import type { Profile, Settings } from '../db/types'
import { levelFromXp } from '../game/level'
import type { Quest } from '../game/quests'
import { featureOpen } from '../game/rewards'
import { STAT_IDS, statValue } from '../game/stats'
import { fmt, formatVolume } from '../lib/format'
import { fmtQuestProgress, fmtQuestValue, questTitle } from '../lib/questText'
import { shownPoints } from '../lib/bossSeen'
import { bossHp } from '../game/season'
import { BossHp } from './BossStage'
import { bossImage, trophyImage } from './bossCanvas'
import { Ring } from './Ring'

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

/** Wochen- und Monatsziele, Bosse und Stats. */
export function Overview({ settings: s, profile }: { settings: Settings; profile: Profile }) {
  const nav = useNavigate()
  const day = useToday()
  const snap = useQuestSnapshot(day)
  const stats = useStatPoints()
  const season = useSeason(day)
  const seasonOpen = featureOpen('seasons', levelFromXp(profile.xp).level, profile.prestige)
  const longTerm = snap?.quests.filter((q) => q.kind !== 'daily') ?? []
  const boss = snap?.boss
  // Der Hieb selbst passiert auf der Saison-Seite
  const seen = season ? shownPoints(season.info.index, season.points) : 0
  const seenHp = season ? bossHp(seen, season.goal) : 100
  const fresh = season ? season.points - seen : 0

  return (
    <>
      {longTerm.length > 0 && (
        <section className="week-rings" aria-label="Wochen- und Monatsziele" >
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
        </section>
      )}

      {(boss || (season && seasonOpen)) && (
        <section className="card bosses" >
          {season && seasonOpen && (
            <button className="boss-row season-boss" style={{ '--season': season.info.def.color } as React.CSSProperties} onClick={() => nav('/saison')}>
              <img className="boss-face" src={seen >= season.goal ? trophyImage(season.info.def.id) : bossImage(season.info.def.id, seenHp)} width={104} height={104} alt="" />
              <span className="boss-info">
                <span className="card-row">
                  <span className="eyebrow" style={{ color: 'var(--season)' }}>{season.info.name} · Woche {season.info.week} von {SEASON.weeks}</span>
                  <span aria-hidden="true">›</span>
                </span>
                <span className="boss-name">{season.info.def.boss}</span>
                <BossHp value={seenHp} label="Leben des Saison-Bosses" />
                {fresh > 0
                  ? <span className="boss-fresh">Neuer Hieb bereit: −{fmt(fresh)}</span>
                  : <span className="muted" style={{ fontSize: 13 }}>{season.defeated ? 'Besiegt!' : `Noch ${seenHp} % Leben`}</span>}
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
        </section>
      )}

      <section className="stats"  aria-label="Stats">
        {STAT_IDS.map((id) => {
          const v = stats ? statValue(id, stats[id]) : 0
          return (
            <div className="stat" key={id} aria-label={`${STATS[id].label}: ${v}`}>
              <span className="eyebrow" aria-hidden="true">{STATS[id].short}</span>
              <span className="num" style={{ color: STAT_COLOR[id] }}>{fmt(v)}</span>
            </div>
          )
        })}
      </section>
    </>
  )
}
