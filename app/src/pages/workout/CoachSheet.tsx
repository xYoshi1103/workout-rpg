import { useEffect, useState } from 'react'
import type { Exercise } from '../../config/exercises'
import { chooseCoach, swapForPlan } from '../../db/coach'
import type { SetRecord, Settings, WorkoutRecord } from '../../db/types'
import { similar, type CoachIdea, type Stall } from '../../game/coach'
import { formatWeight } from '../../lib/format'
import { setWords } from '../../lib/liftText'
import { Icon } from '../../ui/Icon'
import { Sheet } from '../../ui/Sheet'

/** Vorschläge, wenn eine Übung nicht weitergeht. Du entscheidest, nichts passiert von allein. */
export function CoachSheet(props: {
  open: boolean
  stall: Stall
  exercise: Exercise
  workout: WorkoutRecord
  /** Der erste Satz beim Neuaufbau */
  lighter: Pick<SetRecord, 'weightKg' | 'reps'>
  /** Bisheriges Gewicht im ersten Satz */
  usual: number
  settings: Settings
  onOther: () => void
  onClose: () => void
}) {
  const { stall, exercise: e, workout, settings: s, onClose } = props
  const [swap, setSwap] = useState(false)
  useEffect(() => { if (props.open) setSwap(false) }, [props.open])

  const text: Record<CoachIdea, { title: string; why: string }> = {
    less: { title: 'Leichter neu aufbauen', why: `Heute ${formatWeight(props.lighter.weightKg, s.weightUnit)} statt ${formatWeight(props.usual, s.weightUnit)}, dafür sauber und mit mehr Wiederholungen. Danach geht es Schritt für Schritt wieder hoch.` },
    rest: { title: 'Eine Minute länger pausieren', why: stall.fades ? 'Deine Wiederholungen fallen von Satz zu Satz stark ab. Das spricht eher für zu kurze Pausen als für zu wenig Kraft.' : 'Mit mehr Erholung zwischen den Sätzen schaffst du hinten oft eine Wiederholung mehr.' },
    swap: { title: 'Ähnliche Übung nehmen', why: 'Dieselben Muskeln, eine etwas andere Bewegung. Das bringt oft wieder Schwung hinein.' },
  }
  const choose = (idea: CoachIdea | 'keep') => {
    if (idea === 'swap') return setSwap(true)
    void chooseCoach(e.id, idea)
    onClose()
  }
  const take = (id: string) => {
    void chooseCoach(e.id, 'swap')
    void swapForPlan(workout, e.id, id)
    onClose()
  }

  return (
    <Sheet open={props.open} title={swap ? 'Wodurch ersetzen?' : 'Was du probieren kannst'} onClose={onClose}>
      {swap ? (
        <>
          <p className="muted coach-lead">{workout.program ? 'Der Tausch gilt bis zum Ende deines Plans. Im Plan kannst du ihn jederzeit zurücknehmen.' : 'Der Tausch gilt für dieses Training.'}</p>
          <div className="rows">
            {similar(e.id, workout.exerciseIds).map((x) => <button key={x.id} type="button" onClick={() => take(x.id)}><strong lang="de">{x.name}</strong><Icon name="next" /></button>)}
          </div>
          <button className="btn-ghost" onClick={props.onOther}>Alle Übungen ansehen</button>
          <button className="btn-ghost" onClick={() => setSwap(false)}>Zurück</button>
        </>
      ) : (
        <>
          <p className="muted coach-lead">Seit {stall.sessions} Trainings war kein Satz besser als vorher, zuletzt {setWords(stall.set, s)}. Das passiert jedem und lässt sich meist lösen.</p>
          {stall.ideas.map((idea, k) => (
            <button key={idea} type="button" className={`coach-idea ${k === 0 ? 'best' : ''}`} onClick={() => choose(idea)}>
              {k === 0 && <em>Passt am besten</em>}
              <strong>{text[idea].title}</strong>
              <span>{text[idea].why}</span>
            </button>
          ))}
          <button className="btn-ghost" onClick={() => choose('keep')}>Weiter wie bisher</button>
        </>
      )}
    </Sheet>
  )
}
