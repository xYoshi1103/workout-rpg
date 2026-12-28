/** Aussehen der Monats-Bosse, Januar bis Dezember (Namen: BOSSES in balance.ts, Bilder: public/bosse/mNN-0|1). */
export const MONTH_BOSS_LOOK = [
  { color: '#ff9a3c', weather: 'ember', light: '#ffe0b8' },
  { color: '#a855f7', weather: 'star', light: '#efe0ff' },
  { color: '#4ade80', weather: 'bubble', light: '#d6ffe2' },
  { color: '#ff6a3d', weather: 'ember', light: '#ffd9c4' },
  { color: '#4db8ff', weather: 'star', light: '#e2f4ff' },
  { color: '#ff4d6a', weather: 'snow', light: '#ffdbe2' },
  { color: '#7dd3fc', weather: 'snow', light: '#f0fbff' },
  { color: '#34d399', weather: 'bubble', light: '#d2fff0' },
  { color: '#7cffa0', weather: 'star', light: '#e0ffe8' },
  { color: '#f59e0b', weather: 'sand', light: '#ffeac2' },
  { color: '#fbbf24', weather: 'sand', light: '#fff3cc' },
  { color: '#ff5a2a', weather: 'ember', light: '#ffd7b0' },
] as const

export const monthBossImageId = (month: number) => `m${String(month + 1).padStart(2, '0')}`
/** Siegerbild: das Abzeichen "Bossbezwinger" */
export const MONTH_TROPHY = 'abzeichen/b1'
