import type { ReactNode } from 'react'
import { MONTH_BOSS_LOOK, MONTH_TROPHY, monthBossImageId } from '../config/bosses'
import { bossLeft, type Boss } from '../game/quests'
import { MONTH_KEY, shownPoints } from '../lib/bossSeen'
import { BossHp } from './BossStage'
import { bossImage } from './bossCanvas'

/** Schaden, der noch nicht als Hieb gezeigt wurde, und das Leben davor. */
export function monthBossSeen(boss: Boss) {
  const damage = 100 - bossLeft(boss)
  const seen = shownPoints(boss.index, damage, MONTH_KEY)
  return { hp: 100 - seen, fresh: damage - seen }
}

export const monthBossPicture = (boss: Boss, hp: number) =>
  hp <= 0 ? `${import.meta.env.BASE_URL}${MONTH_TROPHY}.webp` : bossImage(monthBossImageId(boss.month), hp)

/** Bild, Name und Lebensleiste des Monats-Bosses. */
export function MonthBossFace({ boss, hp, top, children }: { boss: Boss; hp: number; top: ReactNode; children: ReactNode }) {
  return (
    <>
      <img className="boss-face" src={monthBossPicture(boss, hp)} width={104} height={104} alt="" />
      <span className="boss-info">
        {top}
        <span className="boss-name">{boss.name}</span>
        <BossHp value={hp} label={`Leben: ${boss.name}`} />
        {children}
      </span>
    </>
  )
}

export const monthBossStyle = (boss: Boss) => ({ '--season': MONTH_BOSS_LOOK[boss.month].color }) as React.CSSProperties
