import { motion } from 'framer-motion'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { BACKUP_REMINDER_DAYS } from '../config/balance'
import { WEEKDAYS_LONG, WEEKDAYS_SHORT } from '../config/defaults'
import { BLOCK } from '../config/mine'
import { backupDue } from '../db/backup'
import { db } from '../db/db'
import { useStock } from '../db/mine'
import { recapPath, useRecaps } from '../db/recap'
import { startProgramWorkout, useProgram } from '../db/program'
import type { Profile, Settings } from '../db/types'
import { useActiveWorkout, useToday, useWorkoutCount } from '../db/workouts'
import { bodyMap } from '../game/bodyMap'
import { formatMoney, fullMoney } from '../game/money'
import { exercisesOf, programOf, sessionMinutes, shortSession, slotsOf, withSwaps } from '../game/program'
import { recapKey } from '../game/recap'
import { dayNumber, weekStart } from '../lib/date'
import { whenText } from '../lib/when'
import { BodyPicture } from '../ui/BodyPicture'
import { arriveFigure, leaveFigure } from '../ui/glide'
import { downloadBackup } from '../ui/DataSection'
import { Icon } from '../ui/Icon'
import { blockImage } from '../ui/mine/Block'
import { useSale } from '../ui/mine/useSale'

const rise = (i: number) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { delay: i * 0.06, duration: 0.35 } })

export function TodayPage({ settings: s, profile }: { settings: Settings; profile: Profile }) {
  const nav = useNavigate()
  const today = useToday()
  const active = useActiveWorkout()
  const program = useProgram()
  const hasPhotos = useLiveQuery(() => db.photos.count(), []) ?? 0
  const stock = useStock(today)
  const { sell, show } = useSale(s, today)
  const count = useWorkoutCount()
  const recaps = useRecaps()?.filter((r) => r.run === program?.start.run)
  const monday = weekStart(today)
  const trained = useLiveQuery(async () => {
    const days = (await db.workouts.toArray()).filter((w) => w.counted).map((w) => dayNumber(w.startedAt))
    return new Set(days.filter((d) => d >= monday && d <= today))
  }, [monday, today])
  const busy = useRef(false)
  const fig = useRef<HTMLDivElement | null>(null)
  const reduce = s.reduceMotion
  const place = useCallback((el: HTMLDivElement | null) => {
    fig.current = el
    if (el) arriveFigure(el, reduce)
  }, [reduce])
  if (active === undefined || program === undefined) return null

  const next = program?.next ?? null
  const due = !!next && program!.nextDay === today
  const doneToday = !!trained?.has(today)
  /** Das laufende Training kann noch aus einem früheren Plan stammen */
  const plan = active?.program ? programOf(active.program.id) : program?.plan ?? programOf()
  const slot = active?.program ? slotsOf(plan)[active.program.slot] : active ? null : due ? next : null
  const list = slot ? withSwaps(exercisesOf(plan, slot.week, slot.session), program?.start.swaps) : []
  const ids = active ? active.exerciseIds : list.map((x) => x.id)
  const figure = bodyMap(ids, (id) => list.find((x) => x.id === id)?.sets.length ?? 1)
  const sets = list.reduce((a, x) => a + x.sets.length, 0)
  const week = program?.week ?? 0
  const weekDone = (w: number) => !!program && program.slots.every((x) => x.week !== w || program.finished.has(x.index))

  const start = async () => {
    const go = () => {
      leaveFigure(fig.current)
      nav('/workout')
    }
    if (active) return go()
    if (!program || !next || busy.current) return
    busy.current = true // verhindert doppelte Trainings bei langsamem Speicher
    try {
      await startProgramWorkout(db, program.start, next)
      go()
    } finally {
      busy.current = false
    }
  }

  // Nie gesichert: erst fragen, wenn schon etwas zu verlieren ist
  const backup = !active && backupDue(s.lastBackupAt, count >= (s.lastBackupAt ? 1 : 3), BACKUP_REMINDER_DAYS) && (profile.backupSnoozeDay ?? 0) <= today
  const blockLeft = BLOCK.hits - (stock?.mine.blockHits ?? 0)
  const info = list.length ? `${ids.length} Übungen, ${sets} Sätze, etwa ${sessionMinutes(list)} Minuten` : active ? `${ids.length} ${ids.length === 1 ? 'Übung' : 'Übungen'}` : ''

  /** Zur Halbzeit einmal anbieten, höchstens zwei Wochen lang */
  const half = recaps?.find((r) => r.kind === 'half')
  const showHalf = !!half && !active && !!next && !profile.recapSeen?.includes(recapKey(half)) && today - dayNumber(half.at) <= 14
  const finale = recaps?.find((r) => r.kind === 'full')

  const main = active || due ? (
    <>
      {active && <span className="today-live">Läuft gerade</span>}
      <h1 lang="de" className={(active?.session ?? next!.session).length > 8 ? 'mid' : ''}>{active?.session ?? next!.session}</h1>
      <p>{info}</p>
      <button className="btn-primary" onClick={() => void start()}>{active ? 'Training fortsetzen' : 'Training starten'}</button>
    </>
  ) : !program ? (
    <>
      <h1 className="mid">Welcher Plan passt zu dir?</h1>
      <p>Such dir einen aus. Die App sagt dir dann an jedem Tag und bei jedem Satz, was dran ist.</p>
      <button className="btn-primary" onClick={() => nav('/plan')}>Pläne ansehen</button>
      <div className="today-alt"><button className="sec" onClick={() => nav('/workout')}>Ohne Plan trainieren</button></div>
    </>
  ) : !next ? (
    <>
      <h1 className="mid">Alle {program.plan.weeks} Wochen geschafft!</h1>
      <p>{program.slots.length} Trainings, von der ersten bis zur letzten Woche.{hasPhotos > 0 && ' Wenn du magst, mach jetzt dein Nachher-Foto.'}</p>
      <button className="btn-primary" onClick={() => nav(finale ? recapPath(finale) : '/fortschritt')}>{finale ? 'Dein Rückblick' : 'Zeig mir meinen Fortschritt'}</button>
      <div className="today-alt"><button className="sec" onClick={() => nav('/plan')}>Nächsten Plan aussuchen</button></div>
    </>
  ) : (
    <>
      <h1 className={doneToday ? 'mid' : ''}>{doneToday ? 'Für heute geschafft' : program.done ? 'Ruhetag' : 'Bald geht’s los'}</h1>
      <p>{whenText(program.nextDay, today)} ist {next.session} dran.{doneToday || !program.done ? '' : ' Erholung gehört zum Plan.'}</p>
      {!doneToday && <button className="btn-ghost" onClick={() => void start()}>{next.session} schon heute machen</button>}
    </>
  )

  return (
    <div className="app today-page">
      <motion.header className="today-top" {...rise(0)}>
        <h2>{program ? <>Woche {week} <span className="muted">von {program.plan.weeks}</span></> : 'Heute'}</h2>
        <button className="icon-plain" aria-label="Einstellungen" onClick={() => nav('/einstellungen')}><Icon name="gear" /></button>
      </motion.header>
      {program && (
        <div className="weeks-bar" role="img" aria-label={`Woche ${week} von ${program.plan.weeks}`}>
          {Array.from({ length: program.plan.weeks }, (_, k) => {
            const all = program.slots.filter((x) => x.week === k + 1)
            const part = all.filter((x) => program.finished.has(x.index)).length / all.length
            return <i key={k} className={k + 1 === week ? 'now' : ''}><b style={{ width: `${part * 100}%` }} /></i>
          })}
        </div>
      )}
      <motion.div className="day-strip" {...rise(0)} role="list" aria-label="Diese Woche">
        {WEEKDAYS_SHORT.map((name, k) => {
          const d = monday + k
          const done = trained?.has(d)
          const plan = d >= today ? program?.days.get(d) : undefined
          const text = done ? null : plan ? plan.session : 'frei'
          return (
            <span key={name} role="listitem" className={`${d === today ? 'now' : ''} ${done ? 'done' : plan ? 'plan' : 'off'}`} aria-label={`${WEEKDAYS_LONG[k]}: ${done ? 'trainiert' : text}`}>
              <b>{done ? <Icon name="check" size={18} /> : text && shortSession(text)}</b>{name}
            </span>
          )
        })}
      </motion.div>

      <div className={`today-fig ${ids.length ? '' : 'rest'}`} aria-hidden="true"><div ref={place}><BodyPicture map={figure} figure={s.figure} /></div></div>

      <motion.section className="today-lo" {...rise(1)} aria-label="Heute">
        {main}
        {showHalf && (
          <button type="button" className="coach-card today-recap" onClick={() => nav(recapPath(half))}>
            <span><strong>Halbzeit! Dein Rückblick ist da</strong><small>{half.kind === 'half' && `${Math.floor(program!.plan.weeks / 2)} Wochen in einer Minute`}</small></span><Icon name="next" />
          </button>
        )}
        {stock && (
          <div className="today-mine">
            <button className="today-mine-open" onClick={() => nav('/mine')} aria-label={`Zur Mine, dein Geld: ${formatMoney(stock.mine.money)}`}>
              <img src={blockImage(stock.mine.depth, stock.mine.blockHits ?? 0, stock.mine.blocks ?? 0)} alt="" />
              <span><b className="num">{(stock.mine.money < 1e9 ? fullMoney : formatMoney)(stock.mine.money)}</b><small>Block bricht in {blockLeft} {blockLeft === 1 ? 'Satz' : 'Sätzen'}</small></span>
            </button>
            {stock.value > 0 && <button className="today-sell" onClick={() => void sell()}>Verkaufen<small className="num">+{formatMoney(stock.value)}</small></button>}
          </div>
        )}
        {program && week > 1 && !active && doneToday && weekDone(week) && <p className="today-note">Woche {week} ist komplett. Dafür zahlt die Mine ab jetzt dauerhaft mehr.</p>}
        {backup && (
          <div className="notice cyan" role="status">
            <span>
              <strong>Sichere deine Daten</strong>
              <small>{s.lastBackupAt ? `Die letzte Sicherung ist über ${BACKUP_REMINDER_DAYS / 7} Wochen alt.` : 'Alles liegt nur auf diesem Handy.'} Die Datei landet in deinen Downloads.</small>
            </span>
            <span className="notice-actions">
              <button className="btn-ghost small" onClick={() => void downloadBackup()}>Sichern</button>
              <button className="btn-ghost small" onClick={() => void db.profile.update('main', { backupSnoozeDay: today + 7 })}>Später</button>
            </span>
          </div>
        )}
      </motion.section>
      {show}
    </div>
  )
}
