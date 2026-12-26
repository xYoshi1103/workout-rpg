import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useRef, useState, type CSSProperties } from 'react'
import { MATERIALS, UPGRADE, UPGRADES, UPGRADE_BY_ID } from '../../config/mine'
import { db } from '../../db/db'
import { buyUpgrade, type Stock } from '../../db/mine'
import type { Settings } from '../../db/types'
import { jumpMult, kindMult, materialIndex, maxLevels, nextJump, unlockedCount, upgradeCost, upgradeMult } from '../../game/mine'
import { formatMoney } from '../../game/money'
import { buzz } from '../../lib/haptics'
import { mineSound } from '../../lib/mineSound'
import { UpgradeIcon } from './UpgradeIcon'

const AMOUNTS = [1, 10, 'max'] as const
type Amount = (typeof AMOUNTS)[number]
type Moment = { kind: 'jump'; id: string; level: number; mult: number } | { kind: 'new'; id: string }

const factor = (x: number) => (x < 1000 ? x.toLocaleString('de-DE', { maximumFractionDigits: 1 }) : formatMoney(x, 1))
const glow = (level: number) => ({ '--mat': MATERIALS[materialIndex(level)].colors[3] }) as CSSProperties

export function UpgradeList({ stock, settings: s, today }: { stock: Stock; settings: Settings; today: number }) {
  const reduce = !!useReducedMotion() || s.reduceMotion
  const [amount, setAmount] = useState<Amount>(1)
  const [hit, setHit] = useState<{ id: string; n: number; key: number } | null>(null)
  const [moments, setMoments] = useState<Moment[]>([])
  const busy = useRef(false)
  const { ups, money } = stock.mine
  const open = unlockedCount(ups)
  const hidden = UPGRADES[open]

  const buy = async (id: string) => {
    if (busy.current) return
    busy.current = true
    try {
      const r = await buyUpgrade(db, id, today, amount)
      if (!r) return
      const mult = jumpMult(r.to) / jumpMult(r.from)
      const next: Moment[] = []
      if (mult > 1) next.push({ kind: 'jump', id, level: r.to, mult })
      if (r.unlocked) next.push({ kind: 'new', id: UPGRADES[open].id })
      mineSound(s.sound, next.length ? (mult > 1 ? 'vein' : 'reveal') : 'anvil')
      buzz(s.haptics, next.length ? [40, 60, 40, 60, 160] : [30, 90, 50])
      setHit({ id, n: r.to - r.from, key: Date.now() })
      if (next.length) setMoments(next)
    } finally {
      busy.current = false
    }
  }

  const moment = moments[0]
  const nextMoment = () => {
    if (moments[1]) mineSound(s.sound, 'reveal')
    setMoments(moments.slice(1))
  }

  return (
    <section className="ups2" aria-label="Ausbauen">
      <div className="ups-head">
        <div>
          <h2>Ausbauen</h2>
          <small><span>Erz ×{factor(stock.oreMult)}</span> <span>Preis ×{factor(kindMult('preis', ups))}</span></small>
        </div>
        <div className="amounts" role="group" aria-label="Stufen je Kauf">
          {AMOUNTS.map((a) => <button key={a} aria-pressed={amount === a} onClick={() => setAmount(a)}>{a === 'max' ? 'Max' : `${a}×`}</button>)}
        </div>
      </div>

      {UPGRADES.slice(0, open).map((u) => {
        const level = ups[u.id] ?? 0
        const can = maxLevels(u.id, level, money)
        const n = amount === 'max' ? Math.max(1, can) : amount
        const cost = upgradeCost(u.id, level, n)
        const ok = can >= n
        const jump = nextJump(level)
        const popped = hit?.id === u.id ? hit : null
        return (
          <div className={`up2 ${ok ? 'ok' : ''} ${level ? '' : 'fresh'}`} key={u.id} style={glow(level)}>
            <div className="up2-pic">
              <motion.div key={popped?.key ?? 0} initial={false} animate={popped && !reduce ? { scale: [1, 1.28, 0.94, 1], rotate: [0, -9, 4, 0] } : undefined} transition={{ duration: 0.45 }}>
                <UpgradeIcon id={u.id} level={level} size={62} />
              </motion.div>
              {popped && !reduce && (
                <span className="up2-burst" key={`b${popped.key}`} aria-hidden="true">
                  {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--a': `${i * 36}deg` } as CSSProperties} />)}
                  <b className="num">+{popped.n}</b>
                </span>
              )}
            </div>
            <div className="up2-text">
              <div className="up2-name"><strong>{u.label}</strong>{level > 0 ? <span className="up2-lvl num">{level}</span> : <span className="up2-new">Neu</span>}</div>
              <small>{u.text}{level > 0 && <b className="num"> ×{factor(upgradeMult(level))}</b>}</small>
              <div className="up2-bar" role="progressbar" aria-label={`Bis zum Sprung auf Stufe ${jump.at}`} aria-valuemin={jump.from} aria-valuemax={jump.at} aria-valuenow={level}>
                <div style={{ transform: `scaleX(${(level - jump.from) / (jump.at - jump.from)})` }} />
              </div>
              <small className="up2-goal">Ab Stufe {jump.at}: ×{jump.mult}</small>
            </div>
            <button className={`buy2 ${ok ? 'ok' : ''}`} disabled={!ok} onClick={() => void buy(u.id)} aria-label={`${u.label} um ${n} ${n === 1 ? 'Stufe' : 'Stufen'} ausbauen für ${formatMoney(cost)}`}>
              <span className="num">{formatMoney(cost, 1)}</span>
              <small>+{n} {n === 1 ? 'Stufe' : 'Stufen'}</small>
            </button>
          </div>
        )
      })}

      {hidden && (
        <div className="up2 locked">
          <div className="up2-pic"><UpgradeIcon id={hidden.id} level={0} size={62} /></div>
          <div className="up2-text">
            <strong>???</strong>
            <small>Erscheint, wenn {UPGRADES[open - 1].label} Stufe {UPGRADE.unlockAt} hat</small>
          </div>
        </div>
      )}

      <AnimatePresence>
        {moment && (
          <motion.div className="moment" role="dialog" aria-modal="true" aria-label={moment.kind === 'jump' ? 'Großer Sprung' : 'Neuer Ausbau'} style={glow(moment.kind === 'jump' ? moment.level : 25)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={nextMoment}>
            <motion.div key={moment.kind} className="moment-in" initial={reduce ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 15 }}>
              <div className="moment-pic"><span className="moment-rays" aria-hidden="true" /><UpgradeIcon id={moment.id} level={moment.kind === 'jump' ? moment.level : 0} size={176} /></div>
              <div className="eyebrow">{moment.kind === 'jump' ? `Stufe ${moment.level} · ${MATERIALS[materialIndex(moment.level)].name}` : 'Neu entdeckt'}</div>
              <h2>{UPGRADE_BY_ID[moment.id].label}</h2>
              <p>{moment.kind === 'jump' ? <>Wirkt ab jetzt zusätzlich <b className="num">{factor(moment.mult)}-mal</b> so stark</> : UPGRADE_BY_ID[moment.id].text}</p>
            </motion.div>
            <button className="btn-primary" autoFocus onClick={(e) => { e.stopPropagation(); nextMoment() }}>Weiter</button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
