import { MotionConfig } from 'framer-motion'
import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useProfile, useSettings } from './db/settings'
import { Dashboard } from './pages/Dashboard'
import { Onboarding } from './pages/Onboarding'
import { SettingsPage } from './pages/Settings'
import { WorkoutPlaceholder } from './pages/WorkoutPlaceholder'

export default function App() {
  const settings = useSettings()
  const profile = useProfile()

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', !!settings?.reduceMotion)
  }, [settings?.reduceMotion])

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
            <Route path="/workout" element={<WorkoutPlaceholder />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      )}
    </MotionConfig>
  )
}
