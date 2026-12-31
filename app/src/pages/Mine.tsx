import { AnimatePresence, motion } from 'framer-motion'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MINE, MINE_ZONES, ORE_BY_ID, ORES, SMELT } from '../config/mine'
import { db } from '../db/db'
import { digDeeper, useStock } from '../db/mine'
import { updateSettings } from '../db/settings'
import type { Settings } from '../db/types'
import { useActiveWorkout, useToday, useWeekFull, useWorkoutSets } from '../db/workouts'
import { haulOf, heatShare, hitBlock, nextDepth, zoneOf } from '../game/mine'
import { formatMoney, fullMoney } from '../game/money'
import { buzz } from '../lib/haptics'
import { mineSound } from '../lib/mineSound'
import { CoinIcon, ShaftIcon } from '../ui/mine/Icons'
import { BlockCard } from '../ui/mine/Block'
import { OreIcon } from '../ui/mine/OreIcon'
import { OreZoom } from '../ui/mine/OreZoom'
import { UpgradeList } from '../ui/mine/UpgradeList'
import { useSale } from '../ui/mine/useSale'

const times = (x: number) => x.toLocaleString('de-DE', { maximumFractionDigits: 1 })
const pct = (x: number) => `${Math.round(x * 100)} %`

export function MinePage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const today = useToday()
  const stock = useStock(today)
  const weekFull = useWeekFull()
  const { sell, show } = useSale(s, today)
  const [pop, setPop] = useState(0)
  const [zoom, setZoom] = useState<string | null>(null)
  // Sätze aus einem laufenden Workout zählen auf den Block schon mit, gutgeschrieben wird beim Beenden
  const active = useActiveWorkout()
  const activeSets = useWorkoutSets(active?.id)
  const busy = useRef(false)
  if (!stock) return null

  const { mine, lines, value } = stock
  const block = hitBlock(mine.blockHits ?? 0, active ? haulOf(active, activeSets, 1, mine.depth).hits : 0)
  const heat = heatShare(lines)
  const deep = nextDepth(mine.depth, mine.money)

  const dig = async () => {
    if (busy.current) return
    busy.current = true
    try {
      if (!(await digDeeper(db, today))) return
      mineSound(s.sound, 'deep')
      buzz(s.haptics, [60, 60, 60, 60, 140])
      setPop(Date.now())
    } finally {
      busy.current = false
    }
  }

  // Schacht: zwei Schichten darüber, die aktuelle und die zwei nächsten
  const shaft = ORES.slice(Math.max(0, mine.depth - 2), mine.depth + 3)

  const zone = zoneOf(mine.depth)

  return (
    <div className="app mine-page">
      <div className="mine-bg" aria-hidden="true" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}mine/bg-${zone}.webp)` }} />
      <header className="header">
        <h1>Deine Mine<small className="muted">{MINE_ZONES[zone]}</small></h1>
        <button className="icon-btn small" aria-label={s.sound ? 'Ton ausschalten' : 'Ton einschalten'} aria-pressed={s.sound} onClick={() => { void updateSettings({ sound: !s.sound }); mineSound(!s.sound, 'coin1') }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9z" />{s.sound ? <path d="M16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12" /> : <path d="M17 9.500l5 5M22 9.500l-5 5" />}
          </svg>
        </button>
      </header>

      <section className="wealth" aria-label={`Dein Geld: ${formatMoney(mine.money)}`}>
        <CoinIcon size={46} />
        <div>
          <div className="wealth-num num" style={{ '--len': fullMoney(mine.money).length } as React.CSSProperties}>{fullMoney(mine.money)}</div>
          <div className="muted">Insgesamt verdient: {formatMoney(mine.earned)}</div>
        </div>
      </section>

      <BlockCard tier={mine.depth} hits={block.hits} broken={(mine.blocks ?? 0) + block.broken} reduce={s.reduceMotion} />

      <section className={`card store ${value > 0 ? 'full' : ''}`} aria-label="Lager">
        <div className="card-row"><strong>Im Lager</strong>{value > 0 && <span className="store-value num">{formatMoney(value)}</span>}</div>
        {lines.length ? (
          <div className="ore-row">
            {[...lines].reverse().map((l) => (
              <button type="button" key={l.ore.id} className="ore-chip" aria-label={`${formatMoney(l.count, 1)} ${l.ore.name}, groß ansehen`} onClick={() => setZoom(l.ore.id)}><OreIcon id={l.ore.id} size={62} /><b className="num">{formatMoney(l.count, 1)}</b><small>{l.ore.name}</small></button>
            ))}
          </div>
        ) : (
          <p className="muted">{weekFull ? 'Leer. Dein Wochenpensum ist voll. Nach deiner Pause bringt das nächste Training wieder Erz.' : 'Leer. Jeder Satz und jeder Kilometer nach Plan bringt neues Erz.'}</p>
        )}
        {heat != null && (
          <p className="muted heat-note">
            <OreIcon id="kohle" size={30} glow={false} />
            <span>{heat > 0
              ? <>Beim Verkauf schmilzt der Ofen dein Erz. Die Kohle heizt <b>{Math.max(1, Math.round(heat * 100))} %</b> davon, das bringt {Math.round(SMELT.bonus * 100)} % mehr Geld.</>
              : 'Beim Verkauf schmilzt der Ofen dein Erz. Mit Kohle gäbe es dafür mehr Geld.'}</span>
          </p>
        )}
        {stock.restDays > 0 && <p className="muted">Darin: Erz aus {stock.restDays} {stock.restDays === 1 ? 'Ruhetag' : 'Ruhetagen'}. Während du dich erholt hast, lief die Mine weiter.</p>}
        {value > 0
          ? <button className="btn-primary gold" onClick={() => void sell()}>Alles verkaufen</button>
          : <button className="btn-ghost" onClick={() => nav('/')}>Zum Training</button>}
      </section>

      <AnimatePresence>
        {zoom && <OreZoom id={zoom} price={(ORE_BY_ID[zoom]?.price ?? 0) * stock.mult} count={lines.find((l) => l.ore.id === zoom)?.count ?? 0} onClose={() => setZoom(null)} />}
      </AnimatePresence>

      <UpgradeList stock={stock} settings={s} today={today} />

      <section className={`up2 dig ${deep.affordable ? 'ok' : ''}`} aria-label="Tiefer graben" style={{ '--mat': (deep.next ?? ORES[mine.depth]).colors[3] } as React.CSSProperties}>
        <div className="up2-pic">
          <motion.div key={pop} initial={false} animate={pop ? { y: [0, 14, -3, 0] } : undefined} transition={{ duration: 0.55 }}>
            <ShaftIcon size={60} color={(deep.next ?? ORES[mine.depth]).colors[3]} />
          </motion.div>
          {deep.next && <span className="dig-ore"><OreIcon id={deep.next.id} size={34} /></span>}
        </div>
        <div className="up2-text">
          <strong>Tiefer graben</strong>
          <small>{deep.next ? <>Neues Erz: <b>{deep.next.name}</b></> : 'Tiefste Schicht erreicht'}</small>
          {deep.next && <small className="up2-goal">{`${times(deep.next.price / ORES[mine.depth].price)}-mal so wertvoll`}</small>}
        </div>
        {deep.next && (
          <button className={`buy2 ${deep.affordable ? 'ok' : ''}`} disabled={!deep.affordable} onClick={() => void dig()} aria-label={`Tiefer graben für ${formatMoney(deep.next.cost)}`}>
            <span className="num">{formatMoney(deep.next.cost, 1)}</span><small>Graben</small>
          </button>
        )}
      </section>

      <section className="shaft" aria-label="Schichten">
        <AnimatePresence initial={false}>
          {shaft.map((o) => {
            const i = ORES.indexOf(o)
            const state = i < mine.depth ? 'past' : i === mine.depth ? 'now' : 'next'
            return (
              <motion.div layout key={o.id} className={`layer ${state}`} style={{ '--ore': o.colors[3] } as React.CSSProperties} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <OreIcon id={o.id} size={state === 'now' ? 58 : 42} glow={state !== 'next'} />
                <span><strong>{o.name}</strong><small>{state === 'now' ? 'Hier gräbst du gerade' : state === 'past' ? 'Kommt noch vor' : `Für ${formatMoney(o.cost, 1)}`}</small></span>
                <span className="num layer-price">{formatMoney(o.price * stock.mult)}</span>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </section>

      <section className="card boni" aria-label="Preisbonus">
        <div className="card-row"><span className="muted">{stock.weeks} {stock.weeks === 1 ? 'volle Trainingswoche' : 'volle Trainingswochen'}</span><b className="num">+{pct(stock.weeks * MINE.weekBonus)}</b></div>
        {stock.treasureBonus > 0 && <div className="card-row"><span className="muted">Aus früheren Schätzen</span><b className="num">+{pct(stock.treasureBonus)}</b></div>}
        <p className="muted">Höherer Verkaufspreis, dauerhaft. Eine Bestleistung öffnet eine Goldader: Dieser Satz bringt {MINE.veinMult}-mal so viel Erz. Mehr trainieren als im Plan bringt keins.</p>
      </section>

      {show}
    </div>
  )
}
