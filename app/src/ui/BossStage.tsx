import { useEffect, useRef, useState } from 'react'
import { bossHp, type SeasonState } from '../game/season'
import type { Settings } from '../db/types'
import { fmtInt } from '../lib/format'
import { markShown, shownPoints } from '../lib/bossSeen'
import { buzz } from '../lib/haptics'
import { mineSound, warm } from '../lib/mineSound'
import { bossImage, playBoss, trophyImage } from './bossCanvas'

/** Lebensleiste. Der weiße Rest zeigt kurz, wie viel der letzte Hieb gekostet hat. */
export function BossHp({ value, label }: { value: number; label: string }) {
  const width = value > 0 ? `calc(${value}% - 4px)` : '0'
  return (
    <span className="boss-hp" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <i className="lost" style={{ width }} /><i className="left" style={{ width }} />
    </span>
  )
}

/** Der Saison-Boss in groß. Neue Punkte seit dem letzten Besuch treffen ihn als Hieb. */
export function BossStage({ season, settings: s }: { season: SeasonState; settings: Settings }) {
  const { info, points, goal } = season
  const reduce = s.reduceMotion
  // Nur beim Öffnen: Danach gilt, was schon gezeigt wurde
  const [shown, setShown] = useState(() => shownPoints(info.index, points))
  const [won, setWon] = useState(() => bossHp(shown, goal) <= 0)
  const [failed, setFailed] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const hp = bossHp(shown, goal)

  useEffect(() => {
    const from = shown, by = points - from
    const after = bossHp(points, goal)
    if (by > 0) warm(s.sound, after <= 0 ? ['strike', 'vein', 'riser', 'shatter', 'open3'] : ['strike', 'vein'])
    const land = () => {
      markShown(info.index, points)
      setShown(points)
    }
    const scene = playBoss(canvas.current!, {
      id: info.def.id, color: info.def.color, still: reduce, hp: bossHp(from, goal),
      onReady: () => {
        if (by <= 0) return
        land()
        scene.hit(Math.max(1, Math.round(by)), after)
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

  return (
    <section className="boss-stage" aria-label={`Saison-Boss: ${info.def.boss}`}>
      <div className="boss-view">
        <canvas ref={canvas} aria-hidden="true" />
        {failed && <img src={won ? trophyImage(info.def.id) : bossImage(info.def.id, hp)} width={280} height={280} alt="" />}
      </div>
      <div className="boss-plate">
        <div className="card-row">
          <span className="eyebrow" style={{ color: 'var(--season)' }}>{won ? 'Besiegt!' : 'Saison-Boss'}</span>
          <span className="muted">{info.daysLeft === 0 ? 'Letzter Tag' : `${info.daysLeft} Tage übrig`}</span>
        </div>
        <h2>{info.def.boss}</h2>
        <BossHp value={hp} label="Leben des Saison-Bosses" />
        <div className="muted">
          {won ? 'Alle Stufen dieser Saison gehören dir.' : `${hp} % Leben · ${fmtInt(shown)} von ${fmtInt(goal)} Punkten`}
        </div>
      </div>
    </section>
  )
}
