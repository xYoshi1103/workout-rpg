import { useEffect, useRef, useState, type ReactNode } from 'react'
import { bossHp, type SeasonState } from '../game/season'
import type { Settings } from '../db/types'
import { fmtInt } from '../lib/format'
import { markShown, shownPoints } from '../lib/bossSeen'
import { buzz } from '../lib/haptics'
import { mineSound, warm } from '../lib/mineSound'
import { bossImage, playBoss, type BossScene } from './bossCanvas'

/** Lebensleiste. Der weiße Rest zeigt kurz, wie viel der letzte Hieb gekostet hat. */
export function BossHp({ value, label }: { value: number; label: string }) {
  const width = value > 0 ? `calc(${value}% - 4px)` : '0'
  return (
    <span className="boss-hp" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <i className="lost" style={{ width }} /><i className="left" style={{ width }} />
    </span>
  )
}

interface ArenaProps {
  look: Pick<BossScene, 'id' | 'color' | 'weather' | 'light' | 'trophy'>
  settings: Settings
  /** Merkplatz für schon gezeigte Treffer */
  seen: { index: number; key?: string }
  /** Schaden bisher und der Schaden, bei dem der Boss fällt */
  damage: number
  total: number
  /** Zahl beim Hieb */
  hitLabel: (by: number) => string
  name: string
  eyebrow: string
  daysLeft: number
  info: (hp: number, shown: number, won: boolean) => ReactNode
}

/** Ein Boss in groß. Neuer Schaden seit dem letzten Besuch trifft ihn als Hieb. */
export function BossArena({ look, settings: s, seen, damage, total, hitLabel, name, eyebrow, daysLeft, info }: ArenaProps) {
  const reduce = s.reduceMotion
  // Nur beim Öffnen: Danach gilt, was schon gezeigt wurde
  const [shown, setShown] = useState(() => shownPoints(seen.index, damage, seen.key))
  const [won, setWon] = useState(() => bossHp(shown, total) <= 0)
  const [failed, setFailed] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const hp = bossHp(shown, total)

  useEffect(() => {
    const from = shown, by = damage - from
    const after = bossHp(damage, total)
    if (by > 0) warm(s.sound, after <= 0 ? ['strike', 'vein', 'riser', 'shatter', 'open3'] : ['strike', 'vein'])
    const land = () => {
      markShown(seen.index, damage, seen.key)
      setShown(damage)
    }
    const scene = playBoss(canvas.current!, {
      ...look, still: reduce, hp: bossHp(from, total),
      onReady: () => {
        if (by <= 0) return
        land()
        scene.hit(hitLabel(by), true, after)
        mineSound(s.sound, 'strike')
        mineSound(s.sound, 'vein', { rate: 0.8, volume: 0.7 })
        buzz(s.haptics, [60, 30, 60])
      },
      onBreak: () => mineSound(s.sound, 'riser', { volume: 0.7 }),
      onWin: () => {
        setWon(true)
        mineSound(s.sound, 'shatter', { rate: 0.75 })
        mineSound(s.sound, 'open3', { volume: 0.9 })
        buzz(s.haptics, [120, 50, 120, 50, 300])
      },
    }, () => { land(); setFailed(true); setWon(after <= 0) })
    return scene.stop
    // Läuft einmal je Besuch der Seite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const picture = won ? `${import.meta.env.BASE_URL}${look.trophy ?? `bosse/sieg-${look.id}`}.webp` : bossImage(look.id, hp)

  return (
    <section className="boss-stage" aria-label={`${eyebrow}: ${name}`}>
      <div className="boss-view">
        <canvas ref={canvas} aria-hidden="true" />
        {failed && <img src={picture} width={280} height={280} alt="" />}
      </div>
      <div className="boss-plate">
        <div className="card-row">
          <span className="eyebrow" style={{ color: 'var(--season)' }}>{won ? 'Besiegt!' : eyebrow}</span>
          <span className="muted">{daysLeft === 0 ? 'Letzter Tag' : `${daysLeft} Tage übrig`}</span>
        </div>
        <h2>{name}</h2>
        <BossHp value={hp} label={`Leben: ${name}`} />
        <div className="muted">{info(hp, shown, won)}</div>
      </div>
    </section>
  )
}

/** Der Saison-Boss. */
export function BossStage({ season, settings }: { season: SeasonState; settings: Settings }) {
  const { info, points, goal } = season
  return (
    <BossArena
      look={{ id: info.def.id, color: info.def.color }}
      settings={settings}
      seen={{ index: info.index }}
      damage={points}
      total={goal}
      hitLabel={(by) => `−${Math.max(1, Math.round(by))}`}
      name={info.def.boss}
      eyebrow="Saison-Boss"
      daysLeft={info.daysLeft}
      info={(hp, shown, won) => (won ? 'Alle Stufen dieser Saison gehören dir.' : `${hp} % Leben · ${fmtInt(shown)} von ${fmtInt(goal)} Punkten`)}
    />
  )
}
