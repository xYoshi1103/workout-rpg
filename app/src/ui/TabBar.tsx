import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Icon, type IconName } from './Icon'

const TABS: ReadonlyArray<{ to: string; label: string; icon: IconName }> = [
  { to: '/', label: 'Heute', icon: 'home' },
  { to: '/plan', label: 'Pläne', icon: 'plan' },
  { to: '/mine', label: 'Mine', icon: 'mine' },
  { to: '/fortschritt', label: 'Fortschritt', icon: 'chart' },
]

/** Untere Leiste auf den vier Hauptseiten. */
export function TabBar() {
  const { pathname } = useLocation()
  const nav = useNavigate()
  const visible = TABS.some((t) => t.to === pathname)

  useEffect(() => {
    document.body.classList.toggle('has-tabs', visible)
    return () => document.body.classList.remove('has-tabs')
  }, [visible])

  if (!visible) return null
  return (
    <nav className="tabbar" aria-label="Hauptmenü">
      {TABS.map((t) => (
        <button key={t.to} className={pathname === t.to ? 'on' : ''} aria-current={pathname === t.to ? 'page' : undefined} onClick={() => nav(t.to)}>
          <span className="tab-icon"><Icon name={t.icon} /></span>
          {t.label}
        </button>
      ))}
    </nav>
  )
}
