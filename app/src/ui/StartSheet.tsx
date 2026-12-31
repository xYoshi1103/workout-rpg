import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import type { Program } from '../config/program'
import { db } from '../db/db'
import { pausedRun, startProgram, useProgram } from '../db/program'
import { updateSettings } from '../db/settings'
import { useToday } from '../db/workouts'
import { slotsOf } from '../game/program'
import { weekStart, weekdayOf } from '../lib/date'
import { Sheet } from './Sheet'

/** Fragt vor dem Start, wann es losgeht, und bietet einen angefangenen Durchgang zum Fortsetzen an */
export function StartSheet({ plan, open, onClose }: { plan: Program; open: boolean; onClose: () => void }) {
  const nav = useNavigate()
  const today = useToday()
  const running = useProgram()
  const paused = useLiveQuery(() => pausedRun(db, plan.id, running?.start.run), [plan.id, running?.start.run])
  const other = running && running.next && running.plan.id !== plan.id ? running.plan : null
  const go = async (save: () => Promise<unknown>) => {
    await save()
    onClose()
    nav('/')
  }
  return (
    <Sheet open={open} title={`${plan.name} starten`} onClose={onClose}>
      {other && <p className="muted" style={{ margin: 0 }}>Es läuft immer nur ein Plan. „{other.name}“ {other.retired ? 'endet damit. Deine Trainings daraus bleiben.' : 'macht dann Pause, und du kannst später dort weitermachen.'}</p>}
      {paused && (
        <button className="btn-primary" onClick={() => void go(() => updateSettings({ program: { run: paused.run, day: today, id: plan.id } }))}>
          Weitermachen bei Training {paused.done + 1} von {slotsOf(plan).length}
        </button>
      )}
      <button className={paused ? 'btn-ghost' : 'btn-primary'} onClick={() => void go(() => startProgram(plan.id, today))}>{paused ? 'Heute von vorn beginnen' : 'Heute starten'}</button>
      {weekdayOf(today) !== 0 && <button className="btn-ghost" onClick={() => void go(() => startProgram(plan.id, weekStart(today) + 7))}>{paused ? 'Am Montag von vorn beginnen' : 'Am Montag starten'}</button>}
    </Sheet>
  )
}
