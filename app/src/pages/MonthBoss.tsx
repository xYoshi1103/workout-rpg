import { useNavigate } from 'react-router-dom'
import { MONTH_BOSS_LOOK, MONTH_TROPHY, monthBossImageId } from '../config/bosses'
import { useQuestSnapshot } from '../db/history'
import type { Settings } from '../db/types'
import { useToday } from '../db/workouts'
import { bossLeft } from '../game/quests'
import { MONTH_KEY } from '../lib/bossSeen'
import { formatVolume } from '../lib/format'
import { BossArena } from '../ui/BossStage'

export function MonthBossPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const day = useToday()
  const boss = useQuestSnapshot(day)?.boss
  if (!boss) return null
  const { color, weather, light } = MONTH_BOSS_LOOK[boss.month]
  const month = new Date(Date.UTC(2000, boss.month, 1)).toLocaleDateString('de-DE', { month: 'long', timeZone: 'UTC' })
  const left = bossLeft(boss)

  return (
    <div className="app season-page" style={{ '--season': color } as React.CSSProperties}>
      <header className="header">
        <div>
          <div className="eyebrow" style={{ color }}>Monats-Boss</div>
          <h1>{month}</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>

      <BossArena
        key={boss.id}
        look={{ id: monthBossImageId(boss.month), color, weather, light, trophy: MONTH_TROPHY }}
        settings={s}
        seen={{ index: boss.index, key: MONTH_KEY }}
        damage={100 - left}
        total={100}
        hitLabel={(by) => `−${Math.round(by)} %`}
        name={boss.name}
        eyebrow="Monats-Boss"
        daysLeft={boss.daysLeft}
        info={(hp, _shown, won) => (won ? `Du hast ${boss.reward} XP bekommen.` : `${hp} % Leben · ${formatVolume(boss.dealt, s.weightUnit)} von ${formatVolume(boss.hp, s.weightUnit)}`)}
      />

      <section className="card">
        <strong>So besiegst du ihn</strong>
        <p className="muted" style={{ margin: '6px 0 0' }}>
          Jedes bewegte Kilo ist Schaden, Laufen und Cardio zählen auch. Fällt er bis Monatsende, bekommst du {boss.reward} XP. Schaffst du es nicht, passiert nichts: Nächsten Monat kommt ein neuer.
        </p>
      </section>
    </div>
  )
}
