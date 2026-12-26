import { AnimatePresence } from 'framer-motion'
import { useRef, useState } from 'react'
import { db } from '../../db/db'
import { sellAll, type Sale } from '../../db/mine'
import type { Settings } from '../../db/types'
import { warmSounds } from '../../lib/mineSound'
import { SaleShow } from './SaleShow'

/** Verkaufen von überall: `sell()` starten und `show` irgendwo in die Seite setzen. */
export function useSale(settings: Settings, today: number) {
  const [sale, setSale] = useState<{ sale: Sale; treasure?: string } | null>(null)
  const busy = useRef(false)
  const sell = async () => {
    if (busy.current) return
    busy.current = true
    try {
      warmSounds(settings.sound) // im Tipp starten, sonst sperrt der Browser den Ton
      const r = await sellAll(db, today)
      if (r) setSale({ sale: r })
    } finally {
      busy.current = false
    }
  }
  const show = (
    <AnimatePresence>
      {sale && <SaleShow key="sale" sale={sale.sale} treasure={sale.treasure} settings={settings} onClose={() => setSale(null)} />}
    </AnimatePresence>
  )
  return { sell, show, play: (s: Sale, treasure?: string) => setSale({ sale: s, treasure }) }
}
