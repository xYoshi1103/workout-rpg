import { useNavigate } from 'react-router-dom'
import { useChests, useLuck } from '../db/engagement'
import { useMetrics } from '../db/history'
import { almostThere } from '../game/achievements'
import { fmtInt } from '../lib/format'
import { HubLinks } from '../ui/HubLinks'

export function HeroPage() {
  const nav = useNavigate()
  const luck = useLuck()
  const chestsOpen = useChests()?.waiting.length ?? 0
  const ach = useMetrics()
  const close = ach ? almostThere(ach.metrics, ach.unlocked) : null

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Belohnungen</div>
          <h1>Glück</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück" onClick={() => nav(-1)}>✕</button>
      </header>

      <HubLinks
        label="Glück"
        items={[
          { to: '/truhen', title: 'Truhen', sub: chestsOpen > 0 ? `${chestsOpen} ${chestsOpen === 1 ? 'Truhe wartet' : 'Truhen warten'}` : luck ? `Glücksleiste ${luck.filled}/${luck.goal}` : 'Für echte Rekorde', hot: chestsOpen > 0 },
          { to: '/meisterschaft', title: 'Karten', sub: 'Eine Karte je Übung, mit Rang und Glanz' },
          { to: '/belohnungen', title: 'Sammlung', sub: 'Farben, Embleme, Titel' },
          {
            to: '/erfolge',
            title: 'Abzeichen und Ränge',
            sub: close ? `Fast: ${close.def.name} (${fmtInt(Math.floor(close.share * close.def.threshold))}/${fmtInt(close.def.threshold)})` : `${ach?.unlocked.size ?? 0} freigeschaltet`,
          },
        ]}
      />
    </div>
  )
}
