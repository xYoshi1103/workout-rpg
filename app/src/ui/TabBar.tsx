import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useSpins } from '../db/engagement'

const Icon = ({ d }: { d: string }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

const TABS = [
  { to: '/', label: 'Heute', d: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6' },
  { to: '/held', label: 'Held', d: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4' },
  { to: '/fortschritt', label: 'Fortschritt', d: 'M4 20V10M10 20V4M16 20v-8M22 20H2' },
  { to: '/mehr', label: 'Mehr', d: 'M5 12h.01M12 12h.01M19 12h.01' },
] as const

const PATHS: string[] = TABS.map((t) => t.to)

/** Untere Leiste auf den vier Hauptseiten. */
export function TabBar() {
  const { pathname } = useLocation()
  const nav = useNavigate()
  const spins = useSpins()?.open ?? 0
  const visible = PATHS.includes(pathname)

  useEffect(() => {
    document.body.classList.toggle('has-tabs', visible)
    return () => document.body.classList.remove('has-tabs')
  }, [visible])

  if (!visible) return null
  return (
    <nav className="tabbar" aria-label="Hauptmenü">
      {TABS.map((t) => (
        <button key={t.to} className={pathname === t.to ? 'on' : ''} aria-current={pathname === t.to ? 'page' : undefined} onClick={() => nav(t.to)}>
          <span className="tab-icon">
            <Icon d={t.d} />
            {t.to === '/held' && spins > 0 && <span className="tab-dot" aria-label={`${spins} Dreh wartet`} />}
          </span>
          {t.label}
        </button>
      ))}
    </nav>
  )
}
