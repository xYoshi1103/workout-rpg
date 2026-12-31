import { WORLDS } from '../config/worlds'
import { updateWorld, useProfile } from '../db/settings'
import { activeWorld } from '../game/worlds'

/** Farbwelt der ganzen App wählen. Gilt sofort. */
export function WorldPicker() {
  const p = useProfile()
  const now = activeWorld(p?.world).id
  return (
    <div className="worlds" role="radiogroup" aria-label="Farbwelt">
      {WORLDS.map((w) => {
        const c = w.colors
        return (
          <button key={w.id} type="button" role="radio" aria-checked={now === w.id} className="world-card" onClick={() => void updateWorld(w.id)}>
            <span className="world-pic" aria-hidden="true" style={{ background: `radial-gradient(90% 90% at 75% 10%, ${c.heroGlow}, transparent 70%), linear-gradient(${c.hero}, ${c.bg})` }}>
              <i style={{ background: c.violet }} /><i style={{ background: c.hot }} /><i style={{ background: c.warm }} />
            </span>
            <strong>{w.name}</strong>
            <small className="muted">{w.text}</small>
          </button>
        )
      })}
    </div>
  )
}
