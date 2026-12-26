import { AnimatePresence, motion } from 'framer-motion'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MINE, ORES, UPGRADES, type Track } from '../config/mine'
import { db } from '../db/db'
import { useChests, useLuck } from '../db/engagement'
import { useMetrics } from '../db/history'
import { buyUpgrade, digDeeper, useStock, useTreasures } from '../db/mine'
import { updateSettings } from '../db/settings'
import type { Settings } from '../db/types'
import { useToday } from '../db/workouts'
import { almostThere } from '../game/achievements'
import { nextDepth, trackCost, trackName } from '../game/mine'
import { formatMoney, fullMoney } from '../game/money'
import { fmtInt } from '../lib/format'
import { buzz } from '../lib/haptics'
import { mineSound, saleDemo, saleSound, SALE_SOUNDS } from '../lib/mineSound'
import { Choice } from '../ui/controls'
import { HubLinks } from '../ui/HubLinks'
import { CartIcon, CoinIcon, PickIcon, ShaftIcon } from '../ui/mine/Icons'
import { OreIcon } from '../ui/mine/OreIcon'
import { useSale } from '../ui/mine/useSale'

const times = (x: number) => x.toLocaleString('de-DE', { maximumFractionDigits: 1 })
const pct = (x: number) => `${Math.round(x * 100)} %`

export function MinePage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const today = useToday()
  const stock = useStock(today)
  const treasures = useTreasures()
  const waiting = useChests()?.waiting.length ?? 0
  const luck = useLuck()
  const ach = useMetrics()
  const close = ach ? almostThere(ach.metrics, ach.unlocked) : null
  const { sell, show } = useSale(s, today)
  const [pop, setPop] = useState<{ what: string; n: number } | null>(null)
  const busy = useRef(false)
  if (!stock) return null

  const { mine, lines, value } = stock
  const deep = nextDepth(mine.depth, mine.money, stock.level)
  const kept = (treasures ?? []).filter((t) => t.state === 'kept').length
  const fresh = (treasures ?? []).filter((t) => t.state === 'new').length

  const purchase = async (what: 'pick' | 'cart' | 'depth') => {
    if (busy.current) return
    busy.current = true
    try {
      const ok = what === 'depth' ? await digDeeper(db, today) : await buyUpgrade(db, what, today)
      if (!ok) return
      mineSound(s.sound, what === 'depth' ? 'deep' : 'anvil')
      buzz(s.haptics, what === 'depth' ? [60, 60, 60, 60, 140] : [30, 90, 50])
      setPop({ what, n: Date.now() })
    } finally {
      busy.current = false
    }
  }

  const upgradeRow = (t: Track) => {
    const level = mine[t]
    const cost = trackCost(t, level)
    const ok = mine.money >= cost
    return (
      <div className="up-row" key={t}>
        <motion.span className="up-icon" key={pop?.what === t ? pop.n : 0} animate={pop?.what === t ? { scale: [1, 1.45, 1], rotate: [0, -18, 0] } : undefined} transition={{ duration: 0.4 }}>
          {t === 'pick' ? <PickIcon level={level} /> : <CartIcon level={level} />}
        </motion.span>
        <span className="up-text">
          <strong>{UPGRADES[t].label}</strong>
          <small>{trackName(t, level)}<br />Weiter: +{Math.round((UPGRADES[t].mult - 1) * 100)} % {UPGRADES[t].effect}</small>
        </span>
        <button className={`buy ${ok ? 'ok' : ''}`} disabled={!ok} onClick={() => void purchase(t)} aria-label={`${UPGRADES[t].label} verbessern für ${formatMoney(cost)}`}>
          <CoinIcon size={18} />{formatMoney(cost)}
        </button>
      </div>
    )
  }

  // Schacht: zwei Schichten darüber, die aktuelle und die zwei nächsten
  const shaft = ORES.slice(Math.max(0, mine.depth - 2), mine.depth + 3)

  return (
    <div className="app mine-page">
      <header className="header">
        <div className="eyebrow">Deine Mine</div>
        <button className="icon-btn small" aria-label={s.sound ? 'Ton ausschalten' : 'Ton einschalten'} aria-pressed={s.sound} onClick={() => { void updateSettings({ sound: !s.sound }); mineSound(!s.sound, 'clink0') }}>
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

      <section className={`card store ${value > 0 ? 'full' : ''}`} aria-label="Lager">
        <div className="card-row"><span className="eyebrow">Im Lager</span>{value > 0 && <span className="store-value num">{formatMoney(value)}</span>}</div>
        {lines.length ? (
          <div className="ore-row">
            {[...lines].reverse().map((l) => (
              <span key={l.ore.id} className="ore-chip"><OreIcon id={l.ore.id} size={54} /><b className="num">{formatMoney(l.count, 1)}</b><small>{l.ore.name}</small></span>
            ))}
          </div>
        ) : (
          <p className="muted">Leer. Jeder Arbeitssatz und jeder Kilometer nach Plan bringt Erz.</p>
        )}
        {stock.restDays > 0 && <p className="muted">Darin: Erz aus {stock.restDays} {stock.restDays === 1 ? 'Ruhetag' : 'Ruhetagen'}. Während du dich erholt hast, lief die Mine weiter.</p>}
        {value > 0
          ? <button className="btn-primary gold" onClick={() => void sell()}>Alles verkaufen</button>
          : <button className="btn-ghost" onClick={() => nav('/workout')}>Zum Training</button>}
      </section>

      {(waiting > 0 || fresh > 0) && (
        <button className="notice violet" onClick={() => nav(waiting > 0 ? '/truhen' : '/schatzkammer')}>
          <span>
            <strong>{waiting > 0 ? (waiting === 1 ? 'Eine Kiste wartet' : `${waiting} Kisten warten`) : fresh === 1 ? 'Ein Schatz wartet' : `${fresh} Schätze warten`}</strong>
            <small>{waiting > 0 ? 'In jeder steckt ein Schatz' : 'Verkaufen oder behalten?'}</small>
          </span>
          <span className="reward">{waiting > 0 ? 'Öffnen' : 'Entscheiden'}</span>
        </button>
      )}

      <section className="card ups" aria-label="Ausbauen">
        <div className="eyebrow">Ausbauen</div>
        {upgradeRow('pick')}
        {upgradeRow('cart')}
        <div className="up-row">
          <motion.span className="up-icon" key={pop?.what === 'depth' ? pop.n : 0} animate={pop?.what === 'depth' ? { y: [0, 14, -3, 0] } : undefined} transition={{ duration: 0.55 }}>
            <ShaftIcon color={(deep.next ?? ORES[mine.depth]).colors[3]} />
          </motion.span>
          <span className="up-text">
            <strong>Tiefer graben</strong>
            <small>{!deep.next ? 'Tiefste Schicht erreicht' : deep.levelOk ? `Neues Erz: ${deep.next.name}, ${times(deep.next.price / ORES[mine.depth].price)}-mal so wertvoll` : `Neues Erz: ${deep.next.name}. Dafür brauchst du Level ${deep.needLevel}, du bist auf ${stock.level}`}</small>
          </span>
          {deep.next && (deep.levelOk ? (
            <button className={`buy ${deep.affordable ? 'ok' : ''}`} disabled={!deep.affordable} onClick={() => void purchase('depth')} aria-label={`Tiefer graben für ${formatMoney(deep.next.cost)}`}>
              <CoinIcon size={18} />{formatMoney(deep.next.cost)}
            </button>
          ) : <span className="buy lock">Level {deep.needLevel}</span>)}
        </div>
      </section>

      <section className="shaft" aria-label="Schichten">
        <AnimatePresence initial={false}>
          {shaft.map((o) => {
            const i = ORES.indexOf(o)
            const state = i < mine.depth ? 'past' : i === mine.depth ? 'now' : 'next'
            return (
              <motion.div layout key={o.id} className={`layer ${state}`} style={{ '--ore': o.colors[3] } as React.CSSProperties} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <OreIcon id={o.id} size={state === 'now' ? 58 : 42} glow={state !== 'next'} />
                <span><strong>{o.name}</strong><small>{state === 'now' ? 'Hier gräbst du gerade' : state === 'past' ? 'Kommt noch vor' : `Ab Level ${o.level}`}</small></span>
                <span className="num layer-price">{formatMoney(o.price * stock.mult)}</span>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </section>

      <section className="card boni" aria-label="Preisbonus">
        <div className="card-row"><span className="muted">{stock.weeks} {stock.weeks === 1 ? 'erfüllte Planwoche' : 'erfüllte Planwochen'}</span><b className="num">+{pct(stock.weeks * MINE.weekBonus)}</b></div>
        <div className="card-row"><span className="muted">{kept} {kept === 1 ? 'behaltener Schatz' : 'behaltene Schätze'}</span><b className="num">+{pct(stock.treasureBonus)}</b></div>
        <p className="muted">Höherer Verkaufspreis, dauerhaft. Eine Bestleistung öffnet eine Goldader: Dieser Satz bringt {MINE.veinMult}-mal so viel Erz. Mehrtraining über den Plan bringt keins.</p>
      </section>

      <section className="card boni" aria-label="Klang beim Verkaufen">
        <div className="eyebrow">Klang beim Verkaufen</div>
        <Choice
          label="Klang beim Verkaufen"
          cols={2}
          value={saleSound(s.saleSound).id}
          options={SALE_SOUNDS.map((x) => ({ value: x.id, label: x.name }))}
          onChange={(id) => { void updateSettings({ saleSound: id, sound: true }); saleDemo(id) }}
        />
        <p className="muted">Antippen spielt eine Hörprobe.</p>
      </section>

      <HubLinks
        label="Belohnungen"
        items={[
          { to: '/truhen', title: 'Kisten', sub: waiting > 0 ? `${waiting} ${waiting === 1 ? 'Kiste wartet' : 'Kisten warten'}` : luck ? `Glücksleiste ${luck.filled}/${luck.goal}` : 'Für echte Rekorde', hot: waiting > 0 },
          { to: '/schatzkammer', title: 'Schatzkammer', sub: fresh > 0 ? 'Eine Entscheidung wartet' : kept > 0 ? `${kept} ${kept === 1 ? 'Schatz' : 'Schätze'}` : 'Noch leer', hot: fresh > 0 },
          { to: '/meisterschaft', title: 'Übungskarten', sub: 'Eine Karte je Übung, mit Rang und Glanz' },
          { to: '/belohnungen', title: 'Sammlung', sub: 'Farben, Embleme, Titel' },
          { to: '/erfolge', title: 'Abzeichen und Ränge', sub: close ? `Fast: ${close.def.name} (${fmtInt(Math.floor(close.share * close.def.threshold))}/${fmtInt(close.def.threshold)})` : `${ach?.unlocked.size ?? 0} freigeschaltet` },
        ]}
      />
      {show}
    </div>
  )
}
