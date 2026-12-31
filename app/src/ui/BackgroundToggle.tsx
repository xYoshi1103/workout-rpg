import { updateSettings } from '../db/settings'

/** Knopf direkt auf dem Foto: Hintergrund ausblenden oder das Original zeigen */
export function BackgroundToggle({ on, busy }: { on: boolean; busy: boolean }) {
  return (
    <button type="button" className="bg-pill" onClick={() => void updateSettings({ bodyOnly: !on })}>
      {busy ? 'Wird ausgeschnitten …' : on ? 'Original zeigen' : 'Hintergrund entfernen'}
    </button>
  )
}
