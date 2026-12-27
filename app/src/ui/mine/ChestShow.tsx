import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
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
import { playChest } from './chestCanvas'
import { Stars, TreasureChoice, copiesOf } from './TreasureCard'
import { TreasureIcon } from './TreasureIcon'

export function lootInfo(item: string): { title: string; text: string; color: string } {
  if (item === 'freeze') return { title: 'Gratis-Freeze', text: 'Fängt eine verpasste Einheit ab', color: 'var(--orange)' }
  if (item.startsWith('shine:')) return { title: `Glanz: ${getExercise(item.slice(6)).name}`, text: 'Diese Karte glänzt jetzt', color: 'var(--cyan)' }
  const d = describeItem(item)
  return { title: d.name, text: d.kind, color: 'var(--violet)' }
}

const ORDER: readonly TreasureRarity[] = ['selten', 'episch', 'legendaer', 'mythisch']
const TONES = ORDER.map((k) => TREASURE_RARITY[k])
const OPEN = ['open0', 'open1', 'open2', 'open3'] as const
const BUZZ = [[40], [50, 40, 90], [80, 40, 80, 40, 220], [120, 50, 120, 50, 120, 50, 400]]

/** Erst ist nur die Kiste zu sehen, dann der Name des Schatzes, zuletzt die Knöpfe */
type Stage = 'chest' | 'text' | 'done'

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
  const stars = t.state === 'kept' ? starsOf(copies) : 0
  const first = !all.some((x) => x.item === treasure.item && x.id !== treasure.id && x.foundAt <= treasure.foundAt)
  const def = TREASURE_BY_ID[treasure.item]
  const rank = ORDER.indexOf(def.rarity)
  const [stage, setStage] = useState<Stage>('chest')
  const [failed, setFailed] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const scene = useRef<ReturnType<typeof playChest>>(null)
  const foot = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    warm(s.sound, ['charge', 'riser', OPEN[rank]])
    const show = playChest(canvas.current!, {
      tier: chest.tier, item: def.id, rank, tones: TONES.map((r) => ({ color: r.color, light: r.light })), still: reduce,
      space: () => text.current!.offsetTop,
      onHit: (k) => {
        mineSound(s.sound, 'charge', { rate: [1, 1.189, 1.414, 1.682][k], volume: 0.75 + k * 0.15 })
        buzz(s.haptics, 25 + k * 25)
      },
      onRise: (seconds) => mineSound(s.sound, 'riser', { rate: 1.3 / seconds, volume: 0.55 + rank * 0.15 }),
      onOpen: () => {
        mineSound(s.sound, OPEN[rank])
        buzz(s.haptics, BUZZ[rank])
      },
      onText: () => setStage('text'),
      onDone: () => setStage('done'),
    }, () => { setFailed(true); setStage('done') })
    scene.current = show
    // Behalten oder Sterne ändern die Höhe des Texts: Der Schatz rückt mit
    const size = new ResizeObserver(show.wake)
    size.observe(text.current!.parentElement!)
    size.observe(text.current!)
    return () => { size.disconnect(); show.stop() }
    // Läuft genau einmal je Kiste.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (stage === 'done') foot.current?.focus({ preventScroll: true })
  }, [stage])

  const r = TREASURE_RARITY[def.rarity]
  const chance = treasureChance(chest.tier, def.id) * 100
  const done = stage === 'done'

  return createPortal(
    <motion.div
      className={`cshow rank-${rank}`}
      style={{ '--rar': r.color } as React.CSSProperties}
      role="dialog" aria-modal="true" aria-label={`${CHESTS.tiers[chest.tier].name} öffnen`}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={done ? undefined : () => scene.current?.skip()}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <div className="cs-space">{failed && <TreasureIcon id={def.id} size={170} />}</div>
      <div ref={text} className={`cs-text ${stage === 'chest' ? '' : 'in'}`} aria-hidden={stage === 'chest'}>
        {stars > 0 && <Stars n={stars} pop={!reduce} />}
        <div className="cs-rarity">{r.label}</div>
        <h2>{def.name}</h2>
        <p className="muted">
          {first && <b className="cs-new">Neu!</b>} Chance in dieser Kiste: {chance.toLocaleString('de-DE', { maximumFractionDigits: 1 })} %
        </p>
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
