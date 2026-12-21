import { MotionConfig } from 'framer-motion'
import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useProfile, useSettings, useUnlockedIds } from './db/settings'
import { levelFromXp } from './game/level'
import { activeTheme, rewardState } from './game/rewards'
import { RewardsPage } from './pages/Rewards'
import { AchievementsPage } from './pages/Achievements'
import { Dashboard } from './pages/Dashboard'
import { Onboarding } from './pages/Onboarding'
import { SettingsPage } from './pages/Settings'
import { Summary } from './pages/workout/Summary'
import { WorkoutRoute } from './pages/workout/WorkoutRoute'

export default function App() {
  const settings = useSettings()
  const profile = useProfile()

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', !!settings?.reduceMotion)
  }, [settings?.reduceMotion])

  const unlocked = useUnlockedIds()
  const level = levelFromXp(profile?.xp ?? 0).level
  const accent = activeTheme(profile?.theme, rewardState(level, unlocked ?? new Set())).color
  useEffect(() => {
    document.documentElement.style.setProperty('--lime', accent)
  }, [accent])

  if (!settings || !profile) return null

  return (
    <MotionConfig reducedMotion={settings.reduceMotion ? 'always' : 'user'}>
      {!settings.onboarded ? (
        <Onboarding settings={settings} />
      ) : (
        <HashRouter>
          <Routes>
            <Route path="/" element={<Dashboard settings={settings} profile={profile} />} />
            <Route path="/einstellungen" element={<SettingsPage settings={settings} />} />
            <Route path="/erfolge" element={<AchievementsPage profile={profile} />} />
            <Route path="/belohnungen" element={<RewardsPage profile={profile} />} />
            <Route path="/workout" element={<WorkoutRoute settings={settings} />} />
            <Route path="/workout/fertig/:id" element={<Summary settings={settings} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      )}
    </MotionConfig>
  )
}
