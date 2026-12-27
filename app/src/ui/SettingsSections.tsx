import { DEFAULT_SPREAD, SPLITS, WEEKDAYS_LONG, WEEKDAYS_SHORT } from '../config/defaults'
import { BODY_WEIGHT } from '../config/standards'
import { formatDuration, formatWeight } from '../lib/format'
import { buzz } from '../lib/haptics'
import { plannedSessionFor, sessionRotation } from '../game/plan'
import type { Figure, Settings } from '../db/types'
import type { BodyMap } from '../game/bodyMap'
import { BodyPicture } from './BodyPicture'
import { Choice, Section, Stepper, Toggle } from './controls'

export interface SectionProps {
  s: Settings
  set: (patch: Partial<Settings>) => void
}

const FIGURES = [
  { value: 'm', label: 'Männlich' },
  { value: 'f', label: 'Weiblich' },
] as const
const FIGURE_SAMPLE: BodyMap = { side: 'front', crop: 'upper', heat: { schultern: 'hot', bauch: 'hot' } }

export function FigureSection({ s, set, fallback }: SectionProps & { fallback?: Figure }) {
  return (
    <Section title="Deine Figur" hint="Sie zeigt dir, welche Muskeln heute dran sind. Auf Training und Belohnungen hat die Wahl keinen Einfluss.">
      <div className="figures" role="radiogroup" aria-label="Deine Figur">
        {FIGURES.map((f) => (
          <button key={f.value} type="button" role="radio" className="figure-card" aria-checked={(s.figure ?? fallback) === f.value} onClick={() => set({ figure: f.value })}>
            <BodyPicture figure={f.value} map={FIGURE_SAMPLE} width={480} />
            <strong>{f.label}</strong>
          </button>
        ))}
      </div>
    </Section>
  )
}

export function FocusSection({ s, set }: SectionProps) {
  return (
    <Section title="Trainingsfokus" hint="Was trainierst du hauptsächlich?">
      <Choice
        label="Trainingsfokus"
        value={s.focus}
        onChange={(focus) => set({ focus })}
        options={[
          { value: 'gym', label: 'Gym', hint: 'Krafttraining' },
          { value: 'run', label: 'Laufen', hint: 'Distanz, Zeit, Pace' },
          { value: 'both', label: 'Beides', hint: 'Gym plus Laufeinheit in der Rotation' },
        ]}
      />
    </Section>
  )
}

export function GoalSection({ s, set }: SectionProps) {
  return (
    <Section title="Ziel" hint="Beeinflusst Vorschläge, nicht deinen Fortschritt.">
      <Choice
        label="Ziel"
        value={s.goal}
        onChange={(goal) => set({ goal })}
        options={[
          { value: 'muscle', label: 'Muskelaufbau' },
          { value: 'endurance', label: 'Ausdauer' },
          { value: 'maintain', label: 'Fitness halten' },
        ]}
      />
    </Section>
  )
}

export function DaysSection({ s, set }: SectionProps) {
  const n = s.trainingDays.length
  const toggleDay = (d: number) => {
    const has = s.trainingDays.includes(d)
    if (has && n === 1) return // mindestens ein Trainingstag
    set({ trainingDays: has ? s.trainingDays.filter((x) => x !== d) : [...s.trainingDays, d].sort((a, b) => a - b) })
  }
  return (
    <Section title="Trainingstage" hint="Ziele, Quests und Boss passen sich automatisch an. Weniger Training bedeutet keine verpassten Ziele.">
      <div className="count-row" role="group" aria-label="Trainingstage pro Woche">
        {[1, 2, 3, 4, 5, 6, 7].map((c) => (
          <button
            key={c}
            type="button"
            className="count"
            aria-pressed={n === c}
            aria-label={`${c} Tage pro Woche`}
            onClick={() => set({ trainingDays: DEFAULT_SPREAD[c] })}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="days" role="group" aria-label="Wochentage">
        {WEEKDAYS_SHORT.map((label, d) => (
          <button
            key={label}
            type="button"
            className="day"
            aria-pressed={s.trainingDays.includes(d)}
            aria-label={WEEKDAYS_LONG[d]}
            onClick={() => toggleDay(d)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="muted" style={{ fontSize: 14 }}>{n} {n === 1 ? 'Tag' : 'Tage'} pro Woche</div>
    </Section>
  )
}

export function SplitSection({ s, set }: SectionProps) {
  if (s.focus === 'run') {
    return (
      <Section title="Trainingsplan" hint="Bei Fokus Laufen gibt es nur Laufeinheiten.">
        <div className="preview">Alle Trainingstage sind Lauftage.</div>
      </Section>
    )
  }
  const rotation = sessionRotation(s)
  const week = s.trainingDays.map((d) => {
    const date = new Date(2024, 0, 1 + d)
    return `${WEEKDAYS_SHORT[d]}: ${plannedSessionFor(date, s).session}`
  })
  return (
    <Section title="Split" hint="Wie wird dein Training aufgeteilt?">
      <Choice
        label="Split"
        value={s.split}
        onChange={(split) => set({ split })}
        options={SPLITS.map((x) => ({ value: x.id, label: x.label, hint: x.hint }))}
      />
      {s.split === 'custom' && (
        <label>
          <span className="eyebrow">Einheiten, mit Komma getrennt</span>
          <input
            className="text-input"
            style={{ marginTop: 6 }}
            defaultValue={s.customSessions.join(', ')}
            placeholder="z. B. Brust, Rücken, Schultern, Beine"
            onChange={(e) => set({ customSessions: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })}
          />
        </label>
      )}
      <div className="preview" aria-live="polite">
        <strong>Rotation:</strong> {rotation.join(' → ')}
        <br />
        <span className="muted">Eine beispielhafte Woche: {week.join(' · ')}</span>
      </div>
    </Section>
  )
}

export function UnitsSection({ s, set }: SectionProps) {
  return (
    <Section title="Einheiten">
      <Choice
        label="Gewicht"
        cols={2}
        value={s.weightUnit}
        onChange={(weightUnit) => set({ weightUnit })}
        options={[
          { value: 'kg', label: 'Kilogramm' },
          { value: 'lb', label: 'Pfund (lb)' },
        ]}
      />
      <Choice
        label="Distanz"
        cols={2}
        value={s.distanceUnit}
        onChange={(distanceUnit) => set({ distanceUnit })}
        options={[
          { value: 'km', label: 'Kilometer' },
          { value: 'mi', label: 'Meilen' },
        ]}
      />
    </Section>
  )
}

export function BodySection({ s, set }: SectionProps) {
  return (
    <Section title="Körper" hint="Nur für die Kraftstandards im Fortschritt. Bleibt auf deinem Gerät.">
      <div className="card" style={{ padding: '6px 20px' }}>
        <Stepper
          label="Körpergewicht"
          value={s.bodyWeightKg ?? BODY_WEIGHT.default}
          step={0.5}
          min={BODY_WEIGHT.min}
          max={BODY_WEIGHT.max}
          format={(v) => formatWeight(v, s.weightUnit)}
          onChange={(bodyWeightKg) => set({ bodyWeightKg })}
        />
      </div>
    </Section>
  )
}

export function RestSection({ s, set }: SectionProps) {
  const rest = (key: keyof Settings['restSeconds'], label: string) => (
    <Stepper
      label={label}
      value={s.restSeconds[key]}
      step={15}
      min={15}
      max={600}
      format={formatDuration}
      onChange={(v) => set({ restSeconds: { ...s.restSeconds, [key]: v } })}
    />
  )
  return (
    <Section title="Pausenzeiten" hint="Grundwert für den Rest-Timer. Die App passt ihn an Gewicht und Anstrengung an.">
      <div className="card" style={{ padding: '6px 20px' }}>
        {rest('compound', 'Grundübungen')}
        {rest('isolation', 'Isolationsübungen')}
        {rest('core', 'Core & Körpergewicht')}
      </div>
    </Section>
  )
}

export function FeelSection({ s, set }: SectionProps) {
  return (
    <Section title="Gefühl" hint="Animationen, Haptik und Sound.">
      <div className="card" style={{ padding: '6px 20px' }}>
        <Toggle
          label="Animationen"
          hint="Ohne deine Wahl gilt die Einstellung deines Geräts."
          checked={!s.reduceMotion}
          onChange={(on) => set({ reduceMotion: !on, forceMotion: on })}
        />
        <Toggle
          label="Haptik"
          hint="Vibration bei Sätzen und Rekorden."
          checked={s.haptics}
          onChange={(haptics) => {
            set({ haptics })
            buzz(haptics, 20)
          }}
        />
        <Toggle label="Sound" checked={s.sound} onChange={(sound) => set({ sound })} />
      </div>
    </Section>
  )
}
