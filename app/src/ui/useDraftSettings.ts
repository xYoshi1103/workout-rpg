import { useMemo, useState } from 'react'
import { updateSettings } from '../db/settings'
import type { Settings } from '../db/types'

/**
 * Zeigt Änderungen sofort an und speichert sie im Hintergrund.
 * So fühlt sich die Bedienung auch auf Geräten mit langsamem Speicher flott an.
 */
export function useDraftSettings(settings: Settings): { s: Settings; set: (patch: Partial<Settings>) => void } {
  const [draft, setDraft] = useState<Partial<Settings>>({})
  const s = useMemo(() => ({ ...settings, ...draft }), [settings, draft])
  const set = (patch: Partial<Settings>) => {
    setDraft((d) => ({ ...d, ...patch }))
    void updateSettings(patch)
  }
  return { s, set }
}
