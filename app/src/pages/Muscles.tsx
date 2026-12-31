import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getExercise } from '../config/exercises'
import type { MuscleId } from '../config/muscles'
import { isLightWeek, useMuscleWeek } from '../db/muscles'
import { useProgram } from '../db/program'
import type { Settings } from '../db/types'
import { roomLeft, type MuscleState } from '../game/muscleWeek'
import { fmt } from '../lib/format'
import { buzz } from '../lib/haptics'
import { SIDE_MUSCLES, type BodySide } from '../ui/bodyLayers'
import { Icon } from '../ui/Icon'
import { MuscleFigure } from '../ui/MuscleFigure'

const setsWord = (n: number) => `${fmt(n)} ${n === 1 ? 'Satz' : 'Sätze'}`
const ofGoal = (m: MuscleState) => (m.ahead > 0 ? `mit Plan ${fmt(m.sets + m.ahead)} von ${m.goal} Sätzen` : `${fmt(m.sets)} von ${m.goal} Sätzen`)
/** So viele Übungen stehen unter einem Muskel, der Rest wird zusammengefasst */
const ROWS = 3

/** Welche Muskeln haben diese Woche schon gearbeitet? Je heller, desto näher am Richtwert. */
export function MusclesPage({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const { key } = useLocation()
  const [back, setBack] = useState(0)
  const [side, setSide] = useState<BodySide>('front')
  const [picked, setPicked] = useState<MuscleId | null>(null)
  const list = useMuscleWeek(s.goal, back)
  const program = useProgram()
  if (!list || program === undefined) return null

  const light = !back && isLightWeek(program)
  const muscle = list.find((m) => m.id === picked)
  const trained = list.some((m) => m.sets > 0)
  const room = light ? [] : roomLeft(list)

  const pick = (id: MuscleId | null) => {
    buzz(s.haptics, 10)
    if (!id || id === picked) return setPicked(null)
    setPicked(id)
    if (!SIDE_MUSCLES[side].includes(id)) setSide(side === 'front' ? 'back' : 'front')
  }
  const turn = (to: BodySide) => {
    setSide(to)
    if (picked && !SIDE_MUSCLES[to].includes(picked)) setPicked(null)
  }

  const lead = back ? (!trained ? ['Letzte Woche war Pause', 'Da hast du kein Krafttraining eingetragen.'] : room.length ? ['Am wenigsten dran', ''] : ['Alles gut versorgt', 'Jeder Muskel hatte letzte Woche genug zu tun.'])
    : light ? ['Leichte Woche', 'Weniger ist jetzt richtig. Dein Körper holt sich die Kraft für die nächsten Wochen.']
    : room.length ? ['Hier ist noch Platz', '']
    : list.some((m) => m.ahead > 0) ? ['Dein Plan deckt alles ab', 'Was noch dunkel ist, kommt diese Woche noch dran.']
    : ['Alles gut versorgt', 'Jeder Muskel hatte diese Woche genug zu tun.']

  return (
    <div className="app mu">
      <header className="tr-top">
        <button type="button" className="icon-plain" aria-label="Zurück" onClick={() => (key === 'default' ? nav('/fortschritt', { replace: true }) : nav(-1))}><Icon name="back" /></button>
        <h1>{back ? 'Letzte Woche' : 'Deine Woche'}</h1>
        <button type="button" className="sec" onClick={() => { setBack(back ? 0 : 1); setPicked(null) }}>{back ? 'Diese Woche' : 'Letzte Woche'}</button>
      </header>

      <div className="mu-body">
        <MuscleFigure heat={Object.fromEntries(list.map((m) => [m.id, m.heat]))} figure={s.figure} side={side} selected={picked} onPick={pick} reduce={s.reduceMotion} />
        <div className="mu-scale" aria-hidden="true"><i /><span>wenig</span><span>genug</span></div>
        <div className="mu-side" role="group" aria-label="Ansicht">
          <button type="button" aria-pressed={side === 'front'} onClick={() => turn('front')}>Vorne</button>
          <button type="button" aria-pressed={side === 'back'} onClick={() => turn('back')}>Hinten</button>
        </div>
      </div>

      <section className="mu-info" aria-live="polite">
        {muscle ? (
          <>
            <div className="card-row"><h2>{muscle.label}</h2><span className="mu-big num">{fmt(muscle.sets)} <small>von {muscle.goal} Sätzen</small></span></div>
            <div className="mu-meter"><i style={{ transform: `scaleX(${Math.min(1, muscle.sets / muscle.goal)})` }} /></div>
            {muscle.from.slice(0, muscle.from.length > ROWS ? ROWS - 1 : ROWS).map((x) => (
              <div key={x.id} className="mu-ex"><span>{getExercise(x.id).name}{x.helps && <small>hilft mit, zählt halb</small>}</span><b className="num">{setsWord(x.sets)}</b></div>
            ))}
            {muscle.from.length > ROWS && <div className="mu-ex"><span>{muscle.from.length - ROWS + 1} weitere Übungen</span><b className="num">{setsWord(muscle.from.slice(ROWS - 1).reduce((a, x) => a + x.sets, 0))}</b></div>}
            {muscle.ahead > 0 && <p className="mu-ahead">Diese Woche {muscle.ahead === 1 ? 'kommt' : 'kommen'} noch {setsWord(muscle.ahead)} dazu.</p>}
            {!muscle.from.length && !muscle.ahead && <p className="muted">{back ? 'Letzte Woche war er nicht dran.' : 'Diese Woche ist er nicht dran.'}</p>}
          </>
        ) : (
          <>
            <h2>{lead[0]}</h2>
            {lead[1] ? <p className="muted">{lead[1]}</p> : (
              <div className="mu-room">
                {room.map((m) => <button type="button" key={m.id} onClick={() => pick(m.id)}>{m.label}<span className="num">{ofGoal(m)}</span></button>)}
              </div>
            )}
            <p className="muted mu-tip">Tippe auf einen Muskel, um mehr zu sehen.</p>
          </>
        )}
      </section>

      <section className="mu-all" aria-label="Alle Muskeln">
        <h2>Alle Muskeln</h2>
        {list.map((m) => (
          <button type="button" key={m.id} aria-pressed={picked === m.id} onClick={() => { if (picked !== m.id) pick(m.id); window.scrollTo({ top: 0, behavior: s.reduceMotion ? 'auto' : 'smooth' }) }}>
            <span>{m.label}</span><i><b style={{ transform: `scaleX(${Math.min(1, m.sets / m.goal)})` }} /></i><em className="num">{fmt(m.sets)}<small> / {m.goal}</small></em>
          </button>
        ))}
        <p className="muted">Der Richtwert passt zu deinem Ziel und ist kein Muss. Hilft ein Muskel nur mit, zählt der Satz halb.</p>
      </section>
    </div>
  )
}
