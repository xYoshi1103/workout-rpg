import { MotionConfig, useReducedMotion } from 'framer-motion'
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useCustomExercises } from './db/library'
import { useProfile, useSettings } from './db/settings'
import { activeWorld } from './game/worlds'
import { BodyPage } from './pages/Body'
import { CameraPage } from './pages/Camera'
import { ExercisesPage } from './pages/Exercises'
import { LiftPage } from './pages/Lift'
import { MinePage } from './pages/Mine'
import { MusclesPage } from './pages/Muscles'
import { Onboarding } from './pages/Onboarding'
import { PhotosPage } from './pages/Photos'
import { PlansPage } from './pages/Plans'
import { PlanPage } from './pages/Plan'
import { PlanNewPage } from './pages/PlanNew'
import { ProgressPage } from './pages/Progress'
import { RecapPage } from './pages/Recap'
import { RecordsPage } from './pages/Records'
import { SettingsPage } from './pages/Settings'
import { TodayPage } from './pages/Today'
import { Summary } from './pages/workout/Summary'
import { WorkoutRoute } from './pages/workout/WorkoutRoute'
import { WORLD_CHANGED } from './ui/bodyImage'
import { TabBar } from './ui/TabBar'

/** Neue Seiten beginnen oben, nicht an der Scroll-Position der vorigen. */
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    // Klammern nötig: scrollTo liefert in neuen Browsern ein Promise zurück
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function App() {
  const saved = useSettings()
  // Ohne eigene Wahl gilt die Einstellung des Geräts. Alle Seiten bekommen das Ergebnis in `reduceMotion`.
  const system = !!useReducedMotion()
  const reduce = !!saved && (saved.reduceMotion || (system && !saved.forceMotion))
  const settings = useMemo(() => saved && { ...saved, reduceMotion: reduce }, [saved, reduce])
  const profile = useProfile()
  const [onboardedNow, setOnboardedNow] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduce)
  }, [reduce])

  useCustomExercises() // hält die Liste eigener Übungen aktuell (auch nach Backup-Import)
  const world = activeWorld(profile?.world)
  useLayoutEffect(() => {
    const root = document.documentElement
    for (const [k, v] of Object.entries(world.colors)) root.style.setProperty(`--${k}`, v)
    window.dispatchEvent(new Event(WORLD_CHANGED))
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', world.colors.bg)
  }, [world])

  // Nach "Alles zurücksetzen" muss die Einrichtung wieder erscheinen.
  const onboarded = settings?.onboarded
  useEffect(() => {
    if (onboarded) setOnboardedNow(false)
  }, [onboarded])

  if (!settings || !profile) return null

  return (
    <MotionConfig reducedMotion={reduce ? 'always' : 'never'}>
      {!settings.onboarded && !onboardedNow ? (
        <Onboarding settings={settings} onDone={() => setOnboardedNow(true)} />
      ) : (
        <HashRouter>
          <ScrollToTop />
          <TabBar />
          <Routes>
            <Route path="/" element={<TodayPage settings={settings} profile={profile} />} />
            <Route path="/plan" element={<PlansPage settings={settings} />} />
            <Route path="/plan/:id" element={<PlanPage />} />
            <Route path="/mine" element={<MinePage settings={settings} />} />
            <Route path="/fortschritt" element={<ProgressPage settings={settings} />} />
            <Route path="/muskeln" element={<MusclesPage settings={settings} />} />
            <Route path="/rekorde" element={<RecordsPage settings={settings} />} />
            <Route path="/uebung/:id" element={<LiftPage settings={settings} />} />
            <Route path="/rueckblick/:run/:art" element={<RecapPage settings={settings} />} />
            <Route path="/koerper" element={<BodyPage settings={settings} />} />
            <Route path="/fotos" element={<PhotosPage settings={settings} />} />
            <Route path="/fotos/kamera" element={<CameraPage settings={settings} />} />
            <Route path="/einstellungen" element={<SettingsPage settings={settings} />} />
            <Route path="/uebungen" element={<ExercisesPage settings={settings} />} />
            <Route path="/plan-neu" element={<PlanNewPage settings={settings} />} />
            <Route path="/workout" element={<WorkoutRoute settings={settings} />} />
            <Route path="/workout/fertig/:id" element={<Summary settings={settings} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      )}
    </MotionConfig>
  )
}
