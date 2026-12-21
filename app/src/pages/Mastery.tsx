import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { MASTERY, MASTERY_TIERS } from '../config/engagement'
import { getExercise } from '../config/exercises'
import { useMastery } from '../db/engagement'
import { levelPoints } from '../game/mastery'

export function MasteryPage() {
  const nav = useNavigate()
  const list = useMastery()

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Jede Übung wächst</div>
          <h1>Meisterschaft</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>
      <p className="muted" style={{ margin: 0 }}>
        Jeder Arbeitssatz gibt einen Punkt, ein Rekord fünf. Aufwärmsätze zählen nicht. Ab Stufe {MASTERY_TIERS[0].level} trägt die Übung einen Rang.
      </p>

      {list && list.length === 0 && <div className="card muted">Noch keine Übung trainiert. Nach deinem ersten Workout geht es los.</div>}
      {(list ?? []).map((m) => (
        <section key={m.exerciseId} className="card mastery-card">
          <div className="card-row">
            <strong>{getExercise(m.exerciseId).name}</strong>
            <span className="mastery-level">
              Stufe {m.level}{m.tier ? ` · ${m.tier}` : ''}
            </span>
          </div>
          <div className="bar quest slim" role="progressbar" aria-valuenow={Math.round(m.share * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Meisterschaft ${getExercise(m.exerciseId).name}`}>
            <motion.div initial={{ width: 0 }} animate={{ width: `${m.share * 100}%` }} transition={{ duration: 0.7, ease: 'easeOut' }} />
          </div>
          <span className="muted" style={{ fontSize: 13 }}>
            {m.level >= MASTERY.maxLevel ? 'Höchste Stufe erreicht' : `${m.points} von ${levelPoints(m.level + 1)} Punkten bis Stufe ${m.level + 1}`}
          </span>
        </section>
      ))}

      <section className="section">
        <h2>Ränge</h2>
        <div className="card" style={{ display: 'grid', gap: 6 }}>
          {MASTERY_TIERS.map((t) => (
            <div key={t.name} className="card-row">
              <span>{t.name}</span>
              <span className="muted">ab Stufe {t.level}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
