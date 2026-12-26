import { WORLDS } from '../config/worlds'
import { updateLook, useProfile } from '../db/settings'
import { levelFromXp } from '../game/level'
import { activeWorld, worldOpen } from '../game/worlds'

/** Farbwelt der ganzen App wählen. Gilt sofort. */
export function WorldPicker() {
  const p = useProfile()
  const level = levelFromXp(p?.xp ?? 0).level
  const now = activeWorld(p?.world, level, p?.prestige).id
  return (
    <div className="worlds" role="radiogroup" aria-label="Farbwelt">
      {WORLDS.map((w) => {
        const open = worldOpen(w, level, p?.prestige)
        const c = w.colors
        return (
          <button key={w.id} type="button" role="radio" aria-checked={now === w.id} disabled={!open} className="world-card" onClick={() => void updateLook({ world: w.id })}>
            <span className="world-pic" aria-hidden="true" style={{ background: `radial-gradient(90% 90% at 75% 10%, ${c.heroGlow}, transparent 70%), linear-gradient(${c.hero}, ${c.bg})` }}>
              <i style={{ background: c.violet }} /><i style={{ background: c.hot }} /><i style={{ background: c.warm }} />
            </span>
            <strong>{w.name}</strong>
            <small className="muted">{open ? w.text : `Ab Level ${w.level}`}</small>
          </button>
        )
      })}
    </div>
  )
}
