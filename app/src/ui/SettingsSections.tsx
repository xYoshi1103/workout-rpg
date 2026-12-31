import { formatDuration } from '../lib/format'
import { buzz } from '../lib/haptics'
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
    <Section title="Deine Figur" hint="Sie zeigt dir, welche Muskeln heute dran sind. Auf dein Training hat die Wahl keinen Einfluss.">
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

export function GoalSection({ s, set }: SectionProps) {
  return (
    <Section title="Ziel" hint="Bestimmt im freien Training Sätze und Wiederholungen. Dein 10-Wochen-Programm hat eigene Vorgaben.">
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
    <Section title="Pausenzeiten" hint="Für das freie Training. Im 10-Wochen-Programm gelten die Pausen aus dem Plan.">
      <div className="card" style={{ padding: '6px 20px' }}>
        {rest('compound', 'Grundübungen')}
        {rest('isolation', 'Isolationsübungen')}
        {rest('core', 'Bauch und Körpergewicht')}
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
