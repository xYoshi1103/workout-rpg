import { useNavigate } from 'react-router-dom'

export function WorkoutPlaceholder() {
  const nav = useNavigate()
  return (
    <div className="app">
      <div className="eyebrow">Workout-Modus</div>
      <h1>Kommt in Phase 2</h1>
      <p className="muted">Hier entstehen Satz-Logging mit Ein-Tap, der Rest-Timer und das Speichern in der Datenbank.</p>
      <div className="footer-actions">
        <button className="btn-ghost" onClick={() => nav('/')}>Zurück</button>
      </div>
    </div>
  )
}
