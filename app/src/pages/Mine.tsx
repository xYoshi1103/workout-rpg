import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MINE, MINE_ZONES, ORE_BY_ID, ORES, SMELT } from '../config/mine'
import { db } from '../db/db'
import { useChests } from '../db/engagement'
import { digDeeper, settleCrew, useStock, useTreasures } from '../db/mine'
import { updateSettings } from '../db/settings'
import type { Settings } from '../db/types'
import { useActiveWorkout, useToday, useWeekFull, useWorkoutSets } from '../db/workouts'
import { haulOf, heatShare, hitBlock, nextDepth, zoneOf } from '../game/mine'
import { formatMoney, fullMoney } from '../game/money'
import { buzz } from '../lib/haptics'
import { mineSound } from '../lib/mineSound'
import { HubLinks } from '../ui/HubLinks'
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
  // Was die Kumpel gesammelt haben, gleich gutschreiben
  useEffect(() => { void settleCrew(db, Date.now()) }, [])
  const today = useToday()
  const stock = useStock(today)
  const weekFull = useWeekFull()
  const treasures = useTreasures()
  const waiting = useChests()?.waiting.length ?? 0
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
  const deep = nextDepth(mine.depth, mine.money, stock.level)
  const kept = (treasures ?? []).filter((t) => t.state === 'kept').length
  const fresh = (treasures ?? []).filter((t) => t.state === 'new').length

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
        <div className="eyebrow">Deine Mine · {MINE_ZONES[zone]}</div>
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
        <div className="card-row"><span className="eyebrow">Im Lager</span>{value > 0 && <span className="store-value num">{formatMoney(value)}</span>}</div>
        {lines.length ? (
          <div className="ore-row">
            {[...lines].reverse().map((l) => (
              <button type="button" key={l.ore.id} className="ore-chip" aria-label={`${formatMoney(l.count, 1)} ${l.ore.name}, groß ansehen`} onClick={() => setZoom(l.ore.id)}><OreIcon id={l.ore.id} size={62} /><b className="num">{formatMoney(l.count, 1)}</b><small>{l.ore.name}</small></button>
            ))}
          </div>
        ) : (
          <p className="muted">{weekFull ? 'Leer. Dein Wochenplan ist geschafft: Bis Montag bringt nur noch Cardio ein wenig Erz.' : 'Leer. Jeder Arbeitssatz und jeder Kilometer nach Plan bringt Erz.'}</p>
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

      <AnimatePresence>
        {zoom && <OreZoom id={zoom} price={(ORE_BY_ID[zoom]?.price ?? 0) * stock.mult} count={lines.find((l) => l.ore.id === zoom)?.count ?? 0} onClose={() => setZoom(null)} />}
      </AnimatePresence>

      <button className="dive-entry crew-entry" onClick={() => nav('/kumpel')}>
        <img src={`${import.meta.env.BASE_URL}kumpel/k${mine.kumpel?.levels[0] ?? 0}-1.webp`} alt="" width={64} height={64} />
        <span>
          <strong>Deine Kumpel</strong>
          <small>{mine.kumpel?.levels.length ? `${mine.kumpel.levels.length} schürfen für dich mit` : 'Bergleute, die nebenher schürfen'}</small>
        </span>
        <span className="dive-entry-go">Ansehen</span>
      </button>

      <button className="dive-entry" onClick={() => nav('/bohrung')}>
        <span>
          <strong>Tiefenbohrung</strong>
          <small>Setz dein Gold: bis ×100 oder alles weg</small>
        </span>
        <span className="dive-entry-go">Bohren</span>
      </button>

      <UpgradeList stock={stock} settings={s} today={today} />

      <section className={`up2 dig ${deep.levelOk && deep.affordable ? 'ok' : ''}`} aria-label="Tiefer graben" style={{ '--mat': (deep.next ?? ORES[mine.depth]).colors[3] } as React.CSSProperties}>
        <div className="up2-pic">
          <motion.div key={pop} initial={false} animate={pop ? { y: [0, 14, -3, 0] } : undefined} transition={{ duration: 0.55 }}>
            <ShaftIcon size={60} color={(deep.next ?? ORES[mine.depth]).colors[3]} />
          </motion.div>
          {deep.next && <span className="dig-ore"><OreIcon id={deep.next.id} size={34} /></span>}
        </div>
        <div className="up2-text">
          <strong>Tiefer graben</strong>
          <small>{deep.next ? <>Neues Erz: <b>{deep.next.name}</b></> : 'Tiefste Schicht erreicht'}</small>
          {deep.next && <small className="up2-goal">{deep.levelOk ? `${times(deep.next.price / ORES[mine.depth].price)}-mal so wertvoll` : `Du bist auf Level ${stock.level}`}</small>}
        </div>
        {deep.next && (deep.levelOk ? (
          <button className={`buy2 ${deep.affordable ? 'ok' : ''}`} disabled={!deep.affordable} onClick={() => void dig()} aria-label={`Tiefer graben für ${formatMoney(deep.next.cost)}`}>
            <span className="num">{formatMoney(deep.next.cost, 1)}</span><small>Graben</small>
          </button>
        ) : <span className="buy2"><small>Ab Level</small><span className="num">{deep.needLevel}</span></span>)}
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

      <HubLinks
        label="Belohnungen"
        items={[{ to: '/belohnungen', title: 'Belohnungen', sub: 'Kisten, Schätze, Abzeichen, Sammlung', hot: waiting > 0 || fresh > 0 }]}
      />
      {show}
    </div>
  )
}
