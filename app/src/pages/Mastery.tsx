import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { MASTERY, MASTERY_TIERS } from '../config/engagement'
import { getExercise } from '../config/exercises'
import { useMastery, useShines } from '../db/engagement'
import { levelPoints } from '../game/mastery'

/** Farbe je Rang der Karte. Unter Stufe 5 gibt es noch keinen Rang. */
const TIER_COLOR: Record<string, string> = {
  '': '#9aa3c7',
  Bronze: '#d08a4e',
  Silber: '#dbe4f5',
  Gold: '#ffd84d',
  Platin: '#7fe7d6',
  Diamant: '#67e8f9',
  Meister: '#c4a1ff',
  Legende: '#ff7bd1',
}

export function MasteryPage() {
  const nav = useNavigate()
  const list = useMastery()
  const shines = useShines()

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Deine Übungen</div>
          <h1>Karten</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>
      <p className="muted" style={{ margin: 0 }}>
        Jede trainierte Übung bekommt eine Karte. Sie wird mit jedem Arbeitssatz (1 Punkt) und jedem Rekord (5 Punkte) besser. Ab Stufe {MASTERY_TIERS[0].level} trägt sie einen Rang.
        Glanz bekommst du aus Rekord-Truhen.
      </p>

      {list && list.length === 0 && <div className="card muted">Noch keine Übung trainiert. Nach deinem ersten Workout bekommst du deine erste Karte.</div>}

      <div className="cards-grid">
        {(list ?? []).map((m, i) => {
          const ex = getExercise(m.exerciseId)
          const shiny = shines?.has(m.exerciseId) ?? false
          const color = TIER_COLOR[m.tier] ?? TIER_COLOR['']
          return (
            <motion.article
              key={m.exerciseId}
              className={`xcard ${shiny ? 'shiny' : ''}`}
              style={{ '--tier': color } as React.CSSProperties}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 8) * 0.04 }}
              aria-label={`${ex.name}, Stufe ${m.level}${m.tier ? `, ${m.tier}` : ''}${shiny ? ', mit Glanz' : ''}`}
            >
              <span className="xcard-group">{ex.group}</span>
              <strong className="xcard-name">{ex.name}</strong>
              <span className="xcard-level num">{m.level}</span>
              <span className="xcard-tier">{m.tier || 'Neu'}{shiny ? ' · Glanz' : ''}</span>
              <span className="bar slim xcard-bar" role="progressbar" aria-valuenow={Math.round(m.share * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Fortschritt ${ex.name}`}>
                <motion.span initial={{ width: 0 }} animate={{ width: `${m.share * 100}%` }} transition={{ duration: 0.7, ease: 'easeOut' }} />
              </span>
              <span className="xcard-sub muted">
                {m.level >= MASTERY.maxLevel ? 'Höchste Stufe' : `${m.points} / ${levelPoints(m.level + 1)} Punkte`}
              </span>
            </motion.article>
          )
        })}
      </div>

      <section className="section">
        <h2>Ränge</h2>
        <div className="card" style={{ display: 'grid', gap: 6 }}>
          {MASTERY_TIERS.map((t) => (
            <div key={t.name} className="card-row">
              <span style={{ color: TIER_COLOR[t.name], fontWeight: 700 }}>{t.name}</span>
              <span className="muted">ab Stufe {t.level}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
