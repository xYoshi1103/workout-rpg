import { RewardHubPage } from './pages/RewardHub'
import { MotionConfig, useReducedMotion } from 'framer-motion'
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useProfile, useRewardState, useSettings } from './db/settings'
import { useCustomExercises } from './db/library'
import { ExercisesPage } from './pages/Exercises'
import { PlanNewPage } from './pages/PlanNew'
import { ProgressPage } from './pages/Progress'
import { levelFromXp } from './game/level'
import { activeTheme } from './game/rewards'
import { activeWorld } from './game/worlds'
import { ReviewStory, ReviewsPage } from './pages/Reviews'
import { RewardsPage } from './pages/Rewards'
import { MonthBossPage } from './pages/MonthBoss'
import { SeasonPage } from './pages/Season'
import { AchievementsPage } from './pages/Achievements'
import { Dashboard } from './pages/Dashboard'
import { Onboarding } from './pages/Onboarding'
import { SettingsPage } from './pages/Settings'
import { GoalsPage } from './pages/Goals'
import { MinePage } from './pages/Mine'
import { CrewPage } from './pages/Crew'
import { DivePage } from './pages/Dive'
import { MasteryPage } from './pages/Mastery'
import { MorePage } from './pages/More'
import { TreasuryPage } from './pages/Treasury'
import { ChestsPage } from './pages/Chests'
import { WORLD_CHANGED } from './ui/bodyImage'
import { TabBar } from './ui/TabBar'
import { Summary } from './pages/workout/Summary'
import { WorkoutRoute } from './pages/workout/WorkoutRoute'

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
  const accent = activeTheme(profile?.theme, useRewardState(profile)).color
  useEffect(() => {
    document.documentElement.style.setProperty('--lime', accent)
  }, [accent])

  const world = activeWorld(profile?.world, levelFromXp(profile?.xp ?? 0).level, profile?.prestige)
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
            <Route path="/" element={<Dashboard settings={settings} profile={profile} />} />
            <Route path="/einstellungen" element={<SettingsPage settings={settings} />} />
            <Route path="/erfolge" element={<AchievementsPage profile={profile} settings={settings} />} />
            <Route path="/fortschritt" element={<ProgressPage settings={settings} profile={profile} />} />
            <Route path="/uebungen" element={<ExercisesPage settings={settings} profile={profile} />} />
            <Route path="/plan-neu" element={<PlanNewPage settings={settings} />} />
            <Route path="/belohnungen" element={<RewardHubPage profile={profile} />} />
            <Route path="/sammlung" element={<RewardsPage profile={profile} />} />
            <Route path="/saison" element={<SeasonPage settings={settings} />} />
            <Route path="/monatsboss" element={<MonthBossPage settings={settings} />} />
            <Route path="/rueckblick" element={<ReviewsPage profile={profile} />} />
            <Route path="/rueckblick/:kind/:start" element={<ReviewStory settings={settings} profile={profile} />} />
            <Route path="/mehr" element={<MorePage settings={settings} profile={profile} />} />
            <Route path="/ziele" element={<GoalsPage settings={settings} />} />
            <Route path="/meisterschaft" element={<MasteryPage settings={settings} />} />
            <Route path="/mine" element={<MinePage settings={settings} />} />
            <Route path="/bohrung" element={<DivePage settings={settings} />} />
            <Route path="/kumpel" element={<CrewPage settings={settings} />} />
            <Route path="/truhen" element={<ChestsPage settings={settings} />} />
            <Route path="/schatzkammer" element={<TreasuryPage settings={settings} />} />
            <Route path="/workout" element={<WorkoutRoute settings={settings} />} />
            <Route path="/workout/fertig/:id" element={<Summary settings={settings} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      )}
    </MotionConfig>
  )
}
