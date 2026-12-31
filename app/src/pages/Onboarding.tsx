import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { db } from '../db/db'
import type { Settings } from '../db/types'
import { useDraftSettings } from '../ui/useDraftSettings'
import { FeelSection, FigureSection, UnitsSection, type SectionProps } from '../ui/SettingsSections'
import { useToday } from '../db/workouts'
import { PROGRAMS } from '../config/program'
import { programOf } from '../game/program'
import { weekStart, weekdayOf } from '../lib/date'
import { Choice, Section } from '../ui/controls'

function ProgramStep({ s, set }: SectionProps) {
  const today = useToday()
  const monday = weekStart(today) + 7
  const p = s.program
  const pick = (id: string, day: number) => set({ program: { run: Date.now(), day, id } })
  return (
    <>
      <Section title="Womit möchtest du anfangen?" hint="Du kannst später jederzeit wechseln.">
        <Choice
          label="Plan"
          value={p ? programOf(p.id).id : 'none'}
          onChange={(v) => (v === 'none' ? set({ program: undefined }) : pick(v, p?.day ?? today))}
          options={[
            ...PROGRAMS.map((x) => ({ value: x.id as string, label: x.name, hint: x.hint })),
            { value: 'none', label: 'Erst mal ohne', hint: 'Frei trainieren oder später aussuchen' },
          ]}
        />
      </Section>
      {p && weekdayOf(today) !== 0 && (
        <Section title="Wann geht es los?">
          <Choice label="Start" cols={2} value={p.day === today ? 'today' : 'monday'} onChange={(v) => pick(programOf(p.id).id, v === 'today' ? today : monday)} options={[{ value: 'today', label: 'Heute' }, { value: 'monday', label: 'Am Montag' }]} />
        </Section>
      )}
    </>
  )
}

const STEPS: Array<{ title: string; render: (p: SectionProps) => React.ReactNode }> = [
  { title: 'Deine Figur', render: (p) => <FigureSection {...p} /> },
  { title: 'Dein Plan', render: (p) => <ProgramStep {...p} /> },
  { title: 'Einheiten und Gefühl', render: (p) => (<><UnitsSection {...p} /><FeelSection {...p} /></>) },
]

export function Onboarding({ settings, onDone }: { settings: Settings; onDone: () => void }) {
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const last = step === STEPS.length - 1
  const { s, set } = useDraftSettings(settings)
  /** Ohne gewählte Figur geht es nicht weiter */
  const open = step === 0 && !s.figure

  const go = (d: number) => {
    setDir(d)
    setStep((x) => x + d)
    window.scrollTo(0, 0)
  }

  const finish = () => {
    // Sofort weiter. Das Speichern läuft im Hintergrund und endet vor dem ersten Workout.
    // Nach "Alles zurücksetzen" steht in der Adresse noch die Seite Einstellungen: immer auf der Startseite landen.
    window.history.replaceState(null, '', '#/')
    onDone()
    void db.transaction('rw', db.settings, db.profile, async () => {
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
          {STEPS[step].render({ s, set })}
        </motion.div>
      </AnimatePresence>

      <div className="footer-actions">
        <button className={open ? 'btn-ghost' : 'btn-primary'} disabled={open} onClick={last ? finish : () => go(1)}>
          {open ? 'Wähle deine Figur' : last ? 'Los geht\u2019s' : 'Weiter'}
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
