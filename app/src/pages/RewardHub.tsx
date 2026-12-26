import { useNavigate } from 'react-router-dom'
import { useLuck, useChests } from '../db/engagement'
import { useMetrics } from '../db/history'
import { useTreasures } from '../db/mine'
import type { Profile } from '../db/types'
import { almostThere } from '../game/achievements'
import { levelFromXp } from '../game/level'
import { currentTitle } from '../game/rewards'
import { useRewardState } from '../db/settings'
import { fmtInt } from '../lib/format'
import { HubLinks } from '../ui/HubLinks'
import { Ring } from '../ui/Ring'

/** Alles Freigespielte an einem Ort: Kisten, Schätze, Abzeichen, Karten und Sammlung. */
export function RewardHubPage({ profile }: { profile: Profile }) {
  const nav = useNavigate()
  const lv = levelFromXp(profile.xp)
  const state = useRewardState(profile)
  const treasures = useTreasures()
  const waiting = useChests()?.waiting.length ?? 0
  const luck = useLuck()
  const ach = useMetrics()
  const close = ach ? almostThere(ach.metrics, ach.unlocked) : null
  const kept = (treasures ?? []).filter((t) => t.state === 'kept').length
  const fresh = (treasures ?? []).filter((t) => t.state === 'new').length

  return (
    <div className="app">
      <header className="header">
        <h1>Belohnungen</h1>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>

      <section className="card reward-level">
        <Ring progress={lv.progress} size={64} stroke={6} color="var(--violet)" fontSize={22}>{lv.level}</Ring>
        <div>
          <strong>{currentTitle(profile.title, lv.level, state)}</strong>
          <div className="muted num">{lv.isMax ? 'Höchstes Level erreicht' : `Noch ${fmtInt(lv.xpRemaining)} XP bis Level ${lv.level + 1}`}</div>
        </div>
      </section>

      <HubLinks
        label="Belohnungen"
        items={[
          { to: '/truhen', title: 'Kisten', sub: waiting > 0 ? `${waiting} ${waiting === 1 ? 'Kiste wartet' : 'Kisten warten'}` : luck ? `Glücksleiste ${luck.filled}/${luck.goal}` : 'Für echte Rekorde', hot: waiting > 0 },
          { to: '/schatzkammer', title: 'Schatzkammer', sub: fresh > 0 ? 'Eine Entscheidung wartet' : kept > 0 ? `${kept} ${kept === 1 ? 'Schatz' : 'Schätze'}` : 'Noch leer', hot: fresh > 0 },
          { to: '/erfolge', title: 'Abzeichen und Ränge', sub: close ? `Fast: ${close.def.name} (${fmtInt(Math.floor(close.share * close.def.threshold))}/${fmtInt(close.def.threshold)})` : `${ach?.unlocked.size ?? 0} freigeschaltet` },
          { to: '/meisterschaft', title: 'Übungskarten', sub: 'Eine Karte je Übung, mit Rang und Glanz' },
          { to: '/sammlung', title: 'Sammlung', sub: 'Farben, Embleme, Titel, Prestige' },
        ]}
      />
    </div>
  )
}
