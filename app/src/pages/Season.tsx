import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { SEASON } from '../config/balance'
import { SEASONS, SEASON_PATH } from '../config/seasons'
import { STORIES, STORY_STAGES } from '../config/story'
import { useClaims, useSeason } from '../db/seasons'
import type { Settings } from '../db/types'
import { useToday } from '../db/workouts'
import { describeItem } from '../game/rewards'
import { stageItem } from '../game/season'
import { fmtInt } from '../lib/format'
import { QuestRow } from '../ui/QuestRow'

export function SeasonPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const season = useSeason(useToday())
  const claims = useClaims()
  if (!season || !claims) return null

  const { info } = season
  const badges = [...claims.values()].filter((x) => x.startsWith('badge:')).map((x) => Number(x.slice(6))).sort((a, b) => a - b)
  const upcoming = SEASONS[(info.index + 1) % SEASONS.length]

  return (
    <div className="app" style={{ '--season': info.def.color } as React.CSSProperties}>
      <header className="header">
        <div>
          <div className="eyebrow" style={{ color: 'var(--season)' }}>Saison · Woche {info.week} von {SEASON.weeks}</div>
          <h1>{info.name}</h1>
          <div className="muted">{info.def.tagline}</div>
        </div>
        <button className="icon-btn" aria-label="Zurück zum Dashboard" onClick={() => nav('/')}>✕</button>
      </header>

      <section className="card season-card">
        <div className="card-row">
          <span className="eyebrow">Saison-Boss</span>
          <span className="muted">{info.daysLeft === 0 ? 'Letzter Tag' : `${info.daysLeft} Tage übrig`}</span>
        </div>
        <div className="quest-title">{info.def.boss}</div>
        <div className="bar season" role="progressbar" aria-valuenow={season.hpPercent} aria-valuemin={0} aria-valuemax={100} aria-label="HP des Saison-Bosses">
          <motion.div initial={{ width: '100%' }} animate={{ width: `${season.hpPercent}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} />
        </div>
        <div className="muted" style={{ marginTop: 10 }}>
          {season.defeated ? 'Besiegt! Alle Stufen dieser Saison gehören dir.' : `Boss-HP: ${season.hpPercent} % · ${fmtInt(season.points)} von ${fmtInt(season.goal)} Punkten`}
        </div>
      </section>

      <section className="section">
        <h2>Belohnungen</h2>
        <div className="season-path">
          {SEASON_PATH.map(({ stage }) => {
            const got = claims.get(`stage:${info.index}:${stage}`)
            const planned = stageItem(info, stage)!
            // Schon in einer früheren Runde gesammelt: dann wartet hier eine Überraschung
            const surprise = !got && (planned === 'drop' || [...claims.values()].includes(planned))
            const item = surprise ? { kind: 'Überraschung', name: 'Lass dich überraschen' } : describeItem(got ?? planned)
            return (
              <div key={stage} className={`season-step ${got ? 'on' : ''}`}>
                <span className="season-stage num" aria-hidden="true">{got ? '✓' : stage}</span>
                <div style={{ minWidth: 0 }}>
                  <strong>{item.name}</strong>
                  <div className="muted" style={{ fontSize: 13 }}>{item.kind}</div>
                </div>
                <span className="muted num" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
                  {got ? 'Erhalten' : `${fmtInt(stage * SEASON.pointsPerStage)} Punkte`}
                </span>
              </div>
            )
          })}
        </div>
      </section>

      <section className="section">
        <h2>Die Geschichte</h2>
        <div className="story-list">
          {STORY_STAGES.map((stage, i) => {
            const open = season.stage >= stage
            return (
              <div key={stage} className={`card story-chapter ${open ? '' : 'locked'}`}>
                <span className="eyebrow" style={{ color: open ? 'var(--season)' : 'var(--muted)' }}>
                  Kapitel {i + 1}{open ? '' : ` · ab Stufe ${stage}`}
                </span>
                <p style={{ margin: 0 }}>{open ? STORIES[info.def.id][i] : 'Noch verborgen. Kämpfe dich in der Saison weiter, um es zu lesen.'}</p>
              </div>
            )
          })}
        </div>
      </section>

      <section className="card quests">
        <span className="eyebrow">Saison-Quests</span>
        {season.quests.map((q) => <QuestRow key={q.id} q={q} s={s} reward={`+${SEASON.questPoints} Punkte`} />)}
      </section>

      <section className="card">
        <strong>So funktioniert es</strong>
        <p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>
          Jede erfüllte Planwoche gibt {SEASON.pointsPerWeek} Punkte, egal wie viele Tage du trainierst. Für den Boss reichen gut sieben
          von {SEASON.weeks} Wochen, Urlaub und Krankheit sind eingeplant. Ein Extra-Tag nach einer vollen Planwoche gibt einmal pro Monat {SEASON.extraDayPoints} Bonuspunkte, weitere bringen nichts, damit
          Mehrtraining nie zum Zwang wird.
          Was du nicht schaffst, kommt in einer späteren Runde wieder.
        </p>
      </section>

      <section className="section">
        <h2>Deine Saison-Abzeichen</h2>
        {badges.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>Hier sammelst du ein Abzeichen für jeden besiegten Saison-Boss.</p>
        ) : (
          <div className="badges">
            {badges.map((i) => {
              const def = SEASONS[i % SEASONS.length]
              return (
                <div key={i} className="badge-card on" style={{ '--rarity': def.color } as React.CSSProperties}>
                  <strong>{def.name}</strong>
                  <span className="muted" style={{ fontSize: 13 }}>{def.boss} besiegt · Saison {i + 1}</span>
                </div>
              )
            })}
          </div>
        )}
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>Danach kommt: <strong style={{ color: upcoming.color }}>{upcoming.name}</strong></p>
      </section>
    </div>
  )
}
