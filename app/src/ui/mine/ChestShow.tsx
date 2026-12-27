import { motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CHESTS } from '../../config/engagement'
import { getExercise } from '../../config/exercises'
import { TREASURE_BY_ID, TREASURE_RARITY, type TreasureRarity } from '../../config/mine'
import type { Opened } from '../../db/engagement'
import { keptItems, useStock, useTreasures, type Sale } from '../../db/mine'
import type { Settings } from '../../db/types'
import { starsOf, treasureChance, treasureWorth } from '../../game/mine'
import { describeItem } from '../../game/rewards'
import { buzz } from '../../lib/haptics'
import { mineSound, warm } from '../../lib/mineSound'
import { ChestArt } from './ChestArt'
import { Sparks, type SparksHandle } from './Sparks'
import { TreasureArt, TreasureChoice, copiesOf } from './TreasureCard'

export function lootInfo(item: string): { title: string; text: string; color: string } {
  if (item === 'freeze') return { title: 'Gratis-Freeze', text: 'Fängt eine verpasste Einheit ab', color: 'var(--orange)' }
  if (item.startsWith('shine:')) return { title: `Glanz: ${getExercise(item.slice(6)).name}`, text: 'Diese Karte glänzt jetzt', color: 'var(--cyan)' }
  const d = describeItem(item)
  return { title: d.name, text: d.kind, color: 'var(--violet)' }
}

const ORDER: readonly TreasureRarity[] = ['selten', 'episch', 'legendaer', 'mythisch']
const OPEN = ['open0', 'open1', 'open2', 'open3'] as const
/**
 * Je Seltenheit mehr: Die Kiste wird bis zu viermal von innen getroffen und wechselt dabei die Farbe.
 * Bei jedem Schlag kann es weitergehen, erst wenn sie aufspringt, steht die Seltenheit fest.
 */
const HIT_AT = [650, 1250, 1980, 2850]
const SHOW = [
  { wait: 520, after: 900, sparks: 45, power: 0.65, shake: 3, extra: [] },
  { wait: 850, after: 1400, sparks: 110, power: 0.9, shake: 8, extra: [] },
  { wait: 1200, after: 2300, sparks: 190, power: 1.15, shake: 14, extra: [460, 950, 1500] },
  // Mythisch: kurz vor dem Aufspringen wird alles dunkel und still
  { wait: 1750, after: 3900, sparks: 260, power: 1.4, shake: 22, extra: [900, 1800, 2300, 2800, 3300] },
] as const
const DARK = 750
const RAINBOW = ['#ff4d7d', '#ffd84d', '#a78bfa', '#22d3ee', '#ffffff', '#ff8a3d']

type Stage = 'charge' | 'dark' | 'open' | 'done'

/** Das Öffnen einer Kiste. Gebucht ist schon alles, die Anzeige kann also jederzeit übersprungen werden. */
export function ChestShow({ opened, settings: s, today, left, onNext, onClose, onSold }: {
  opened: Opened; settings: Settings; today: number; /** So viele Kisten warten noch */ left: number
  onNext: () => void; onClose: () => void; onSold: (sale: Sale, item: string) => void
}) {
  const reduce = s.reduceMotion
  const { chest, loot, treasure } = opened
  const all = useTreasures() ?? []
  const stock = useStock(today)
  const t = all.find((x) => x.id === treasure.id) ?? treasure
  const copies = copiesOf(all, treasure.item)
  const first = !all.some((x) => x.item === treasure.item && x.id !== treasure.id && x.foundAt <= treasure.foundAt)
  const def = TREASURE_BY_ID[treasure.item]
  const rank = ORDER.indexOf(def.rarity)
  const [stage, setStage] = useState<Stage>(reduce ? 'done' : 'charge')
  const [level, setLevel] = useState(reduce ? rank : -1)
  const [boom, setBoom] = useState(0)
  const sparks = useRef<SparksHandle>(null)
  const timers = useRef<number[]>([])
  const popped = useRef(false)
  const foot = useRef<HTMLButtonElement>(null)

  const shown = stage === 'open' || stage === 'done'
  const color = level < 0 ? '#8e9ac4' : TREASURE_RARITY[ORDER[Math.min(level, rank)]].color
  const cfg = SHOW[rank]

  const pop = useCallback(() => {
    if (popped.current) return
    popped.current = true
    mineSound(s.sound, OPEN[rank])
    buzz(s.haptics, [[40], [50, 40, 90], [80, 40, 80, 40, 220], [120, 50, 120, 50, 120, 50, 400]][rank])
    const colors = rank === 3 ? RAINBOW : [TREASURE_RARITY[def.rarity].color, '#ffffff', ...(rank === 2 ? ['#fff2b0', '#ff8a3d'] : [])]
    sparks.current?.burst(cfg.sparks, colors, 0.5, 0.56, cfg.power)
  }, [rank, s.sound, s.haptics, def.rarity, cfg])

  const finish = useCallback(() => {
    timers.current.forEach(clearTimeout)
    pop()
    setLevel(rank)
    setStage('done')
  }, [pop, rank])

  useEffect(() => {
    const later = (ms: number, run: () => void) => { timers.current.push(window.setTimeout(run, ms)) }
    if (reduce) {
      later(0, pop)
      return () => timers.current.forEach(clearTimeout)
    }
    const tint = (k: number) => [TREASURE_RARITY[ORDER[k]].color, '#ffffff']
    // Klänge nach und nach vorbereiten, damit nichts ruckelt
    later(30, () => warm(s.sound, ['charge', 'riser']))
    later(280, () => warm(s.sound, [OPEN[rank]]))
    for (let k = 0; k <= rank; k++) later(HIT_AT[k], () => {
      setLevel(k)
      mineSound(s.sound, 'charge', { rate: [1, 1.189, 1.414, 1.682][k], volume: 0.75 + k * 0.15 })
      buzz(s.haptics, 25 + k * 25)
      sparks.current?.burst(10 + k * 16, tint(k), 0.5, 0.56, 0.45 + k * 0.12)
    })
    const lastHit = HIT_AT[rank]
    const openAt = lastHit + cfg.wait
    const rise = cfg.wait - 180 - (rank === 3 ? DARK : 0)
    later(lastHit + 180, () => { if (rank > 0) mineSound(s.sound, 'riser', { rate: 1300 / rise, volume: 0.55 + rank * 0.15 }) })
    for (let ms = lastHit + 180; ms < lastHit + 180 + rise - 200; ms += 90) later(ms, () => sparks.current?.suck(3 + rank * 3, tint(rank), 0.5, 0.56))
    if (rank === 3) later(openAt - DARK, () => setStage('dark'))
    later(openAt, () => { setStage('open'); setBoom(1); pop() })
    cfg.extra.forEach((ms, i) => later(openAt + ms, () => {
      const big = rank === 3 ? ms === 1800 : ms === 460
      if (big) { setBoom(2); buzz(s.haptics, [60, 40, 160]) }
      sparks.current?.burst(big ? cfg.sparks : 55, rank === 3 ? RAINBOW : ['#ffb52e', '#fff2b0', '#ffffff'], big ? 0.5 : i % 2 ? 0.2 : 0.8, big ? 0.34 : 0.2 + (i % 3) * 0.08, big ? cfg.power : 0.6)
    }))
    later(openAt + cfg.after, () => setStage('done'))
    return () => timers.current.forEach(clearTimeout)
    // Läuft genau einmal je Kiste.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (stage === 'done') foot.current?.focus({ preventScroll: true })
  }, [stage])

  const amp = cfg.shake
  const r = TREASURE_RARITY[def.rarity]
  const chance = treasureChance(chest.tier, def.id) * 100
  const done = stage === 'done'

  return createPortal(
    <motion.div
      className={`cshow s-${stage} rank-${rank}`}
      style={{ '--rar': color, '--power': Math.max(0, level) } as React.CSSProperties}
      role="dialog" aria-modal="true" aria-label={`${CHESTS.tiers[chest.tier].name} öffnen`}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={done ? undefined : finish}
    >
      <motion.div
        key={`shake${boom}`} className="cs-world"
        animate={boom && !reduce ? { x: [0, -amp, amp * 0.8, -amp * 0.6, amp * 0.4, -amp * 0.2, 0], y: [0, amp * 0.6, -amp * 0.7, amp * 0.4, -amp * 0.3, amp * 0.1, 0] } : undefined}
        transition={{ duration: 0.35 + rank * 0.12 }}
      >
        <div className="cs-glow" />
        {!reduce && shown && rank > 0 && <div className="cs-beam" />}
        {!reduce && boom > 0 && Array.from({ length: rank + 1 }, (_, i) => <i key={`${boom}-${i}`} className="cs-ring" style={{ animationDelay: `${i * 0.13}s` }} />)}
        {!reduce && !done && (
          <div className={`cs-chest ${stage === 'open' ? 'is-open' : ''}`}>
            <motion.div initial={{ y: -260, scale: 0.7 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 17 }}>
              <motion.div key={level} animate={level >= 0 && stage === 'charge' ? { scale: [1, 1.12 + level * 0.05, 0.94, 1], rotate: [0, -5 - level * 2, 4 + level * 2, 0], y: [0, -14 - level * 8, 0, 0] } : undefined} transition={{ duration: 0.4 }}>
                <span className={level >= 0 && stage === 'charge' ? 'cs-tremble' : undefined}><ChestArt tier={chest.tier} open={stage === 'open'} size={210} glow={color} /></span>
              </motion.div>
            </motion.div>
          </div>
        )}
      </motion.div>
      {!reduce && <Sparks ref={sparks} />}
      {!reduce && boom > 0 && <div key={`flash${boom}`} className="cs-flash" />}

      <div className="cs-hero">
        {shown && (
          <>
            <motion.div
              className="cs-treasure"
              initial={reduce ? false : { y: 210, scale: 0.05, rotate: rank > 1 ? -540 : -40 }}
              animate={{ y: 0, scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 150 - rank * 22, damping: 14 }}
            >
              {rank > 0 && <span className="cs-rays" aria-hidden="true" />}
              {rank > 1 && <span className="cs-rays two" aria-hidden="true" />}
              <span className="cs-float"><TreasureArt id={def.id} size={170} stars={t.state === 'kept' ? starsOf(copies) : 0} pop={!reduce} /></span>
            </motion.div>
            <div className="cs-rarity" aria-label={r.label}>
              {[...r.label].map((ch, i) => (
                <motion.span key={i} aria-hidden="true" initial={reduce ? false : { scale: 3 + rank, opacity: 0, y: -20 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ delay: 0.25 + rank * 0.12 + i * (rank > 1 ? 0.07 : 0.02), type: 'spring', stiffness: 420, damping: 20 }}>{ch}</motion.span>
              ))}
            </div>
            <motion.h2 initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 + rank * 0.25 }}>{def.name}</motion.h2>
            <motion.p className="muted" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 + rank * 0.25 }}>
              {first && <b className="cs-new">Neu!</b>} Chance in dieser Kiste: {chance.toLocaleString('de-DE', { maximumFractionDigits: 1 })} %
            </motion.p>
          </>
        )}
      </div>

      <div className={`cs-panel ${done ? 'in' : ''}`} inert={!done}>
        {loot.map((item, i) => {
          const info = lootInfo(item)
          return <div key={item + i} className="cs-loot" style={{ '--c': info.color, '--i': i } as React.CSSProperties}><strong>{info.title}</strong><small>{info.text}</small></div>
        })}
        <TreasureChoice t={t} settings={s} today={today} onSold={onSold} copies={copies} worth={treasureWorth(t, stock?.lastValue ?? 0, keptItems(all))} />
        <button ref={foot} className="btn-primary" onClick={left > 0 ? onNext : onClose}>{left > 0 ? `Nächste Kiste (${left})` : 'Fertig'}</button>
        {left > 0 && <button className="cs-later" onClick={onClose}>Später weiter</button>}
      </div>
      {!done && <div className="cs-skip">Tippen zum Überspringen</div>}
    </motion.div>,
    document.body,
  )
}
