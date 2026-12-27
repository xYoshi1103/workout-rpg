import { BLOCK, MINE, ORES, SMELT, UPGRADES } from '../config/mine'
import { weeksToLevels } from './simulate'
import { START_LEVELS, kindMult, nextDepth, priceMult, unlockedCount, upgradeCost, type Levels } from './mine'

/** Gesamtverdienst nach jedem Workout bei 4 Einheiten je Woche, 16 Sätzen und sofortigem Kauf der billigsten Ausbaustufe. */
export function simulateMine(workouts: number, sets = 16) {
  const levelWeeks = weeksToLevels(ORES.map((o) => o.level), 4)
  let money = 0, earned = 0, depth = 0
  const ups: Levels = { ...START_LEVELS }
  const out: Array<{ earned: number; bought: number; open: number; depth: number }> = []
  for (let i = 0; i < workouts; i++) {
    const week = i / 4
    const level = ORES.reduce((a, o, k) => (levelWeeks[k] <= week || k === 0 ? o.level : a), 1)
    const price = MINE.layerWeights.reduce((a, w, k) => a + w * ORES[Math.max(0, depth - k)].price, 0)
    // Rekorde: anfangs fast jedes Mal, später alle paar Workouts
    const veins = week < 8 ? 1 : week < 26 ? 0.5 : 0.25
    // Große Schätze behalten (etwa 10 legendäre und 1 bis 2 mythische im Jahr, dazu Sterne), die kleinen verkaufen
    const treasures = 1.135 ** (week * 0.185) * 1.3 ** (week * 0.03) - 1
    const units = MINE.orePerSet * kindMult('erz', ups) * (sets * (1 + BLOCK.share) + veins * (MINE.veinMult - 1)) * (1 + 0.75 * MINE.restShare)
    const income = units * price * priceMult(kindMult('preis', ups), Math.floor(week) * 0.85, treasures)
      // Der Ofen hat im Schnitt für etwa vier Fünftel genug Kohle
      * ((ups.ofen ?? 0) > 0 && depth > 0 ? 1 + SMELT.bonus * 0.8 : 1)
    const treasure = income * 0.32
    money += income + treasure
    earned += income + treasure
    let bought = 0
    for (;;) {
      const d = nextDepth(depth, money, level)
      const options = [
        ...UPGRADES.slice(0, unlockedCount(ups)).map((u) => ({ cost: upgradeCost(u.id, ups[u.id] ?? 0), buy: () => { ups[u.id] = (ups[u.id] ?? 0) + 1 } })),
        ...(d.next && d.levelOk ? [{ cost: d.next.cost, buy: () => { depth++ } }] : []),
      ].sort((a, b) => a.cost - b.cost)
      if (options[0].cost > money) break
      money -= options[0].cost
      options[0].buy()
      bought++
    }
    out.push({ earned, bought, open: unlockedCount(ups), depth })
  }
  return out
}
