import { MAX_LEVEL, QUEST_START, SIMULATION, STREAK, XP, perSessionScale } from '../config/balance'
import { totalXpForLevel } from './level'
import { sessionBudget } from './xp'

const WEEKS_PER_MONTH = 365.25 / 12 / 7

/** Erwartete XP in Trainingswoche `week` (ab 1). `adherence` = Anteil der geschafften Einheiten. */
export function expectedWeeklyXp(week: number, daysPerWeek: number, adherence = 1, withQuests = true) {
  let training = 0
  let used = 0
  for (let i = 0; i < daysPerWeek; i++) {
    const b = sessionBudget(daysPerWeek, used)
    used += b.share
    training += (SIMULATION.setsPerWorkout * XP.perSet + XP.workoutComplete) * b.factor
  }
  const prs = SIMULATION.prsPerWeek.find((p) => week <= p.untilWeek)!.count * XP.personalRecord
  // Wer Einheiten auslässt, verliert die Streak ab und zu: halber Bonus angenommen.
  const streak = Math.min(STREAK.maxBonus, (week - 1) * STREAK.bonusPerWeek) * (adherence < 1 ? 0.5 : 1)
  const quests = withQuests
    ? SIMULATION.questSuccess *
      (QUEST_START.dailyRewardXp * perSessionScale(daysPerWeek) * daysPerWeek +
        2 * QUEST_START.weeklyRewardXp +
        (QUEST_START.monthlyRewardXp + QUEST_START.bossRewardXp) / WEEKS_PER_MONTH)
    : 0
  return {
    training: training * adherence,
    prs: prs * adherence,
    streak: (training + prs) * adherence * streak,
    quests: quests * adherence,
    total: ((training + prs) * (1 + streak) + quests) * adherence,
  }
}

/** Woche, in der jedes Ziel-Level erreicht wird. */
export function weeksToLevels(levels: number[], daysPerWeek: number, adherence = 1, withQuests = true): number[] {
  const goals = levels.map((l) => totalXpForLevel(Math.min(l, MAX_LEVEL)))
  const result = goals.map(() => Infinity)
  let xp = 0
  for (let week = 1; week <= 1000; week++) {
    const gain = expectedWeeklyXp(week, daysPerWeek, adherence, withQuests).total
    goals.forEach((g, i) => {
      if (result[i] === Infinity && xp + gain >= g) result[i] = week - 1 + (g - xp) / gain
    })
    xp += gain
  }
  return result
}

export const weeksToMonths = (w: number) => w / WEEKS_PER_MONTH
