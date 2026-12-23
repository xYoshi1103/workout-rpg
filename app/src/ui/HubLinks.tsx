import { useNavigate } from 'react-router-dom'

export interface HubItem {
  to: string
  title: string
  sub?: string
  /** Hebt den Eintrag hervor (z. B. wartende Truhe) */
  hot?: boolean
}

/** Zeilen mit Titel, Zusatz und Pfeil. Ersetzt die frühere Kachelwand. */
export function HubLinks({ items, label }: { items: HubItem[]; label: string }) {
  const nav = useNavigate()
  return (
    <nav className="hub" aria-label={label}>
      {items.map((it) => (
        <button key={it.to} className={`hub-row ${it.hot ? 'hot' : ''}`} onClick={() => nav(it.to)}>
          <span>
            <strong>{it.title}</strong>
            {it.sub && <small>{it.sub}</small>}
          </span>
          <span aria-hidden="true" className="hub-chev">›</span>
        </button>
      ))}
    </nav>
  )
}
