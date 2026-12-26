import { motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { SMELT } from '../../config/mine'
import type { Sale } from '../../db/mine'
import type { Settings } from '../../db/types'
import { heatShare } from '../../game/mine'
import { formatMoney } from '../../game/money'
import { buzz } from '../../lib/haptics'
import { mineSound, saleEnd, saleTick, warmSounds } from '../../lib/mineSound'
import { CoinIcon } from './Icons'
import { CoinRain, type CoinRainHandle } from './CoinRain'
import { Odometer, type OdometerHandle } from './Odometer'
import { OreIcon } from './OreIcon'
import { TreasureIcon } from './TreasureIcon'

/** Beschleunigt am Anfang, bremst am Ende: so rattert es am schönsten */
const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2)

/**
 * Der Verkauf: Erz für Erz zählt herunter, das Zählwerk rattert hoch, Münzen fliegen und stapeln sich.
 * Gebucht ist schon alles, die Anzeige kann also jederzeit übersprungen werden.
 */
export function SaleShow({ sale, settings: s, treasure, onClose }: { sale: Sale; settings: Settings; treasure?: string; onClose: () => void }) {
  const reduce = !!useReducedMotion() || s.reduceMotion
  const [active, setActive] = useState(0)
  const [done, setDone] = useState(reduce)
  const odo = useRef<OdometerHandle>(null)
  const rain = useRef<CoinRainHandle>(null)
  const count = useRef<HTMLSpanElement>(null)
  const raf = useRef(0)
  const ended = useRef(false)
  // Ganz verheizte Kohle bringt kein eigenes Geld und bekommt keinen Auftritt
  const rows = sale.lines.filter((l) => l.value > 0)
  const heat = heatShare(sale.lines)
  const per = Math.min(1500, 5200 / Math.max(1, rows.length)) + (rows.length <= 1 ? 900 : 0)
  const row = rows[Math.min(active, rows.length - 1)]

  const finish = useCallback(() => {
    if (ended.current) return
    ended.current = true
    cancelAnimationFrame(raf.current)
    odo.current?.set(sale.after)
    setDone(true)
    saleEnd(s.sound)
    buzz(s.haptics, [70, 50, 160])
    rain.current?.burst(70, 0.5, 0.42, 1.25)
  }, [sale.after, s.sound, s.haptics])

  useEffect(() => {
    warmSounds(s.sound)
    if (reduce) {
      odo.current?.set(sale.after)
      saleEnd(s.sound)
      return
    }
    const parts = Math.max(1, rows.length)
    const total = per * parts
    const start = performance.now() + 450
    let nextCoin = 0
    let nextSound = 0
    let nextBuzz = 0
    let shown = -1
    const tick = (now: number) => {
      const t = Math.max(0, now - start)
      const k = Math.min(parts - 1, Math.floor(t / per))
      const p = ease(Math.min(1, (t - k * per) / per))
      const all = Math.min(1, t / total)
      const base = rows.length ? rows.slice(0, k).reduce((a, l) => a + l.value, 0) + rows[k].value * p : sale.total * p
      odo.current?.set(sale.before + Math.min(sale.total, base), true)
      if (rows[k] && count.current) count.current.textContent = formatMoney(rows[k].count * (1 - p))
      if (k !== shown) {
        shown = k
        setActive(k)
        if (k > 0) rain.current?.burst(8, 0.5, 0.42)
        if (rows[k]?.smelted) mineSound(s.sound, 'smelt', { volume: 0.8 })
      }
      if (t > 0 && now >= nextSound && all < 1) nextSound = now + saleTick(s.sound, all)
      if (t > 0 && now >= nextCoin && all < 1) {
        rain.current?.burst(1 + Math.round(all * 2), 0.5, 0.42, 0.75 + all * 0.4)
        nextCoin = now + 105 - all * 62
      }
      if (t > 0 && now >= nextBuzz && all < 1) {
        buzz(s.haptics, 9)
        nextBuzz = now + 130 - all * 60
      }
      if (all >= 1) finish()
      else raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
    // Läuft genau einmal je Verkauf.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return createPortal(
    <motion.div className="sale" role="dialog" aria-modal="true" aria-label="Verkauf" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={done ? undefined : finish}>
      {!reduce && <CoinRain ref={rain} />}
      <div className="sale-in">
        <div className="sale-item">
          {!done && row ? (
            <motion.div key={row.ore.id} className="sale-ore" initial={{ scale: 0.3, opacity: 0, rotate: -20 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}>
              {row.smelted ? (
                <span className="smelt" style={{ '--t': `${per}ms`, '--ore': row.ore.colors[3] } as React.CSSProperties}>
                  <span className="smelt-fire" aria-hidden="true"><i /><i /><i /><i /><i /></span>
                  <span className="smelt-from"><OreIcon id={row.ore.id} size={132} /></span>
                  <span className="smelt-to"><OreIcon id={row.ore.id} size={132} smelted /></span>
                </span>
              ) : <span className="shake"><OreIcon id={row.ore.id} size={132} /></span>}
              <strong>{row.smelted ? row.ore.product : row.ore.name}</strong>
              <span className="num muted" ref={count}>{formatMoney(row.count)}</span>
            </motion.div>
          ) : !done && treasure ? (
            <div className="sale-ore"><span className="shake"><TreasureIcon id={treasure} size={140} /></span></div>
          ) : (
            <motion.div className="sale-ore" initial={reduce ? false : { scale: 0.2, rotate: -160 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}>
              <span className="sale-rays" aria-hidden="true" />
              <CoinIcon size={128} />
            </motion.div>
          )}
        </div>

        <div className="eyebrow">Dein Geld</div>
        <motion.div className={`sale-money ${done ? 'done' : ''}`} animate={done && !reduce ? { scale: [1, 1.16, 0.97, 1] } : undefined} transition={{ duration: 0.45 }}>
          <Odometer ref={odo} max={sale.after} start={reduce ? sale.after : sale.before} />
        </motion.div>
        <div className="sale-plus num" role="status">
          {done && (
            <motion.span initial={reduce ? false : { scale: 2.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 20 }}>
              +{formatMoney(sale.total)}
            </motion.span>
          )}
        </div>
        {done && rows.length > 0 && (
          <motion.ul className="sale-lines" initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
            {[...sale.lines].reverse().slice(0, 4).map((l) => (
              <li key={l.ore.id}><OreIcon id={l.ore.id} size={28} glow={false} smelted={l.smelted} /><span>{formatMoney(l.count, 1)} {l.smelted ? l.ore.product : l.ore.name}</span><b className="num">{l.value > 0 ? `+${formatMoney(l.value)}` : 'verheizt'}</b></li>
            ))}
            {heat != null && heat > 0 && <li className="sale-heat">Mit Kohle geheizt: {Math.max(1, Math.round(heat * 100))} % der Ware, dafür {Math.round(SMELT.bonus * 100)} % mehr Geld</li>}
          </motion.ul>
        )}
      </div>
      <div className="sale-foot">
        {done ? <button className="btn-primary" autoFocus onClick={onClose}>Weiter</button> : <button className="sale-skip" onClick={finish}>Überspringen</button>}
      </div>
    </motion.div>,
    document.body,
  )
}
