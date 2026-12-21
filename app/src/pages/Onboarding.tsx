import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { db } from '../db/db'
import type { Settings } from '../db/types'
import { updateSettings } from '../db/settings'
import { DaysSection, FeelSection, FocusSection, GoalSection, RestSection, SplitSection, UnitsSection } from '../ui/SettingsSections'
import type { SectionProps } from '../ui/SettingsSections'

const STEPS: Array<{ title: string; render: (p: SectionProps) => React.ReactNode }> = [
  { title: 'Fokus und Ziel', render: (p) => (<><FocusSection {...p} /><GoalSection {...p} /></>) },
  { title: 'Rhythmus', render: (p) => <DaysSection {...p} /> },
  { title: 'Plan', render: (p) => <SplitSection {...p} /> },
  { title: 'Einheiten und Pausen', render: (p) => (<><UnitsSection {...p} /><RestSection {...p} /></>) },
  { title: 'Gefühl', render: (p) => <FeelSection {...p} /> },
]

export function Onboarding({ settings }: { settings: Settings }) {
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const last = step === STEPS.length - 1
  const set = (patch: Partial<Settings>) => void updateSettings(patch)

  const go = (d: number) => {
    setDir(d)
    setStep((x) => x + d)
    window.scrollTo(0, 0)
  }

  const finish = async () => {
    await db.transaction('rw', db.settings, db.profile, async () => {
      await db.settings.update('main', { onboarded: true })
      await db.profile.update('main', { createdAt: Date.now() })
    })
  }

  return (
    <div className="app">
      <div className="steps" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label="Einrichtung">
        {STEPS.map((_, i) => (
          <span key={i} className={i < step ? 'done' : i === step ? 'now' : ''} />
        ))}
      </div>
      <div>
        <div className="eyebrow">Schritt {step + 1} von {STEPS.length}</div>
        {step === 0 && <h1 style={{ marginTop: 6 }}>Willkommen. Stell dein Training ein.</h1>}
        {step === 0 && <p className="muted">Alles lässt sich später in den Einstellungen ändern. Dein Fortschritt bleibt dabei immer erhalten.</p>}
        {step > 0 && <h1 style={{ marginTop: 6 }}>{STEPS[step].title}</h1>}
      </div>

      <AnimatePresence mode="wait" custom={dir}>
        <motion.div
          key={step}
          className="settings-group"
          custom={dir}
          initial={{ opacity: 0, x: dir * 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: dir * -40 }}
          transition={{ duration: 0.2 }}
        >
          {STEPS[step].render({ s: settings, set })}
        </motion.div>
      </AnimatePresence>

      <div className="footer-actions">
        <button className="btn-primary" onClick={last ? finish : () => go(1)}>
          {last ? 'Los geht\u2019s' : 'Weiter'}
        </button>
        {step > 0 && (
          <button className="btn-ghost" onClick={() => go(-1)}>
            Zurück
          </button>
        )}
      </div>
    </div>
  )
}
