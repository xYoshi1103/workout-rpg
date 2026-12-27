import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'framer-motion'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { getExercise } from '../config/exercises'
import { TREASURE_BY_ID, TREASURE_RARITY } from '../config/mine'
import { db } from '../db/db'
import { formatMoney } from '../game/money'
import { TreasureIcon } from '../ui/mine/TreasureIcon'
import { useReviewData } from '../db/seasons'
import { markReviewSeen, useRewardState } from '../db/settings'
import type { Profile, Settings } from '../db/types'
import { useToday } from '../db/workouts'
import { levelFromXp } from '../game/level'
import { buildReview, periodFinds, periodOf, periodsWithTraining, weightComparison, type PeriodFinds, type PeriodKind, type Review } from '../game/review'
import { activeTheme, currentTitle, featureLevel, featureOpen } from '../game/rewards'
import { fmtInt, formatDistance, formatVolume } from '../lib/format'
import { BEFORE, REVIEW_NAME, WEEKDAYS, formatHours, periodLabel } from '../lib/reviewText'
import { renderCard, shareImage, type CardData } from '../lib/shareCard'

const FEATURE = { week: 'weekly-review', month: 'monthly-review', year: 'year-review' } as const
const KINDS: PeriodKind[] = ['week', 'month', 'year']
const LIST_NAME = { week: 'Wochen', month: 'Monate', year: 'Jahre' } as const

/** Übersicht aller Rückblicke. */
export function ReviewsPage({ profile }: { profile: Profile }) {
  const nav = useNavigate()
  const today = useToday()
  const data = useReviewData(today)
  const [all, setAll] = useState(false)
  const level = levelFromXp(profile.xp).level
  if (!data) return null

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Deine Geschichte</div>
          <h1>Rückblicke</h1>
        </div>
        <button className="icon-btn" aria-label="Zurück zum Dashboard" onClick={() => nav('/')}>✕</button>
      </header>
      {KINDS.map((kind) => {
        const open = featureOpen(FEATURE[kind], level, profile.prestige)
        const periods = periodsWithTraining(kind, data.workouts)
        const shown = all ? periods : periods.slice(0, 6)
        return (
          <section key={kind} className="section">
            <h2>{LIST_NAME[kind]}</h2>
            {!open ? (
              <p className="muted" style={{ margin: 0 }}>
                Ab Level {featureLevel(FEATURE[kind])}. Deine Workouts zählen schon jetzt mit, der Rückblick zeigt später auch die Zeit davor.
              </p>
            ) : periods.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>Nach deinem ersten Workout geht es hier los.</p>
            ) : (
              shown.map((p) => (
                <button key={p.start} className="card link-card" onClick={() => nav(`/rueckblick/${kind}/${p.start}`)}>
                  <strong>{periodLabel(p)}</strong>
                  <span className="muted" style={{ fontSize: 13 }}>{p.end > today ? 'Läuft noch' : 'Ansehen'}</span>
                </button>
              ))
            )}
            {open && periods.length > shown.length && <button className="btn-ghost small" onClick={() => setAll(true)}>Alle anzeigen</button>}
          </section>
        )
      })}
    </div>
  )
}

const plural = (n: number, one: string, many: string) => `${fmtInt(n)} ${n === 1 ? one : many}`

interface Slide {
  id: string
  color: string
  body: ReactNode
}

function Big({ over, value, under }: { over: string; value: string; under?: ReactNode }) {
  return (
    <>
      <div className="eyebrow story-over">{over}</div>
      <motion.div className="story-value num" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 16, delay: 0.1 }}>
        {value}
      </motion.div>
      {under && <div className="story-under">{under}</div>}
    </>
  )
}

/** Vergleich mit dem Zeitraum davor. Weniger wird nur genannt, nie bewertet. */
function Compare({ r, s }: { r: Review; s: Settings }) {
  const rows: { label: string; now: number; old: number; f: (n: number) => string }[] = [
    { label: 'Workouts', now: r.workouts, old: r.previous.workouts, f: fmtInt },
    { label: 'Trainingszeit', now: r.minutes, old: r.previous.minutes, f: formatHours },
    { label: 'Volumen', now: r.volumeKg, old: r.previous.volumeKg, f: (n) => formatVolume(n, s.weightUnit) },
    { label: 'Distanz', now: r.km, old: r.previous.km, f: (n) => formatDistance(n, s.distanceUnit) },
    { label: 'Rekorde', now: r.records, old: r.previous.records, f: fmtInt },
    { label: 'XP', now: r.xp, old: r.previous.xp, f: fmtInt },
  ]
  return (
    <>
      <div className="eyebrow story-over">Im Vergleich</div>
      <div className="story-table">
        <span />
        <span className="muted">{BEFORE[r.period.kind]}</span>
        <span className="muted">{r.period.kind === 'week' ? 'Diese Woche' : periodLabel(r.period).split(' ')[0]}</span>
        {rows.filter((x) => x.now > 0 || x.old > 0).map((x) => (
          <div key={x.label} className="story-row">
            <span>{x.label}</span>
            <span className="muted num">{x.f(x.old)}</span>
            <span className="num" style={x.now > x.old ? { color: 'var(--slide)' } : undefined}>{x.f(x.now)}{x.now > x.old ? ' ↑' : ''}</span>
          </div>
        ))}
      </div>
    </>
  )
}

function ShareSlide({ card, name }: { card: CardData; name: string }) {
  const [img, setImg] = useState<{ blob: Blob; url: string } | null>(null)
  const [note, setNote] = useState('')
  const key = JSON.stringify(card)
  useEffect(() => {
    let url = ''
    let gone = false
    renderCard(JSON.parse(key) as CardData).then(
      (blob) => {
        if (gone) return
        url = URL.createObjectURL(blob)
        setImg({ blob, url })
      },
      () => setNote('Das Bild konnte auf diesem Gerät nicht erstellt werden.'),
    )
    return () => {
      gone = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [key])

  return (
    <>
      <div className="eyebrow story-over">Deine Karte</div>
      {img && <img className="story-card" src={img.url} alt={`${card.heading} ${card.period}: ${card.stats.map((x) => `${x.label} ${x.value}`).join(', ')}`} />}
      <button
        className="btn-ghost story-share"
        disabled={!img}
        onClick={async () => {
          const r = await shareImage(img!.blob, name)
          setNote(r === 'saved' ? 'Bild gespeichert.' : '')
        }}
      >
        Bild teilen oder speichern
      </button>
      <div className="muted" role="status" style={{ minHeight: 20, fontSize: 13 }}>{note || 'Das Bild entsteht auf deinem Gerät. Nur du entscheidest, wer es sieht.'}</div>
    </>
  )
}

function buildSlides(r: Review, s: Settings, running: boolean, card: CardData, finds: PeriodFinds | undefined): Slide[] {
  const { kind } = r.period
  const label = periodLabel(r.period)
  const out: Slide[] = []
  const add = (id: string, color: string, body: ReactNode) => out.push({ id, color, body })
  const lifted = formatVolume(r.volumeKg, s.weightUnit)
  const ran = formatDistance(r.km, s.distanceUnit)

  add('start', 'var(--violet)', (
    <Big over={REVIEW_NAME[kind]} value={label} under={running ? 'Ein Zwischenstand, es geht noch weiter.' : 'Schauen wir, was du geschafft hast.'} />
  ))
  add('workouts', 'var(--cyan)', (
    <Big
      over="Trainiert"
      value={plural(r.workouts, 'Workout', 'Workouts')}
      under={
        <>
          {formatHours(r.minutes)} nur für dich.
          {!running && r.planned > 0 && r.workouts >= r.planned && <div className="almost">Plan komplett erfüllt!</div>}
        </>
      }
    />
  ))
  if (r.volumeKg > 0) {
    const cmp = weightComparison(r.volumeKg)
    add('volume', 'var(--lime)', <Big over="Bewegt" value={lifted} under={cmp ? `Das ist ${cmp}.` : `In ${plural(r.sets, 'Arbeitssatz', 'Arbeitssätzen')}.`} />)
  }
  if (r.km > 0) add('km', 'var(--cyan)', <Big over="Gelaufen" value={ran} under="Jeder Kilometer zählt für deine Ausdauer." />)
  if (r.records > 0) {
    add('records', 'var(--orange)', (
      <Big
        over="Neue Bestwerte"
        value={plural(r.records, 'Rekord', 'Rekorde')}
        under={r.recordExercises.slice(0, 3).map((id) => <div key={id}>{getExercise(id).name}</div>)}
      />
    ))
  }
  if (r.topExercise) {
    add('top', 'var(--violet)', (
      <Big
        over="Deine Lieblingsübung"
        value={getExercise(r.topExercise.id).name}
        under={
          <>
            {fmtInt(r.topExercise.sets)}-mal eingetragen.
            {r.topWeekday !== null && <div>Dein stärkster Tag: {WEEKDAYS[r.topWeekday]}.</div>}
            {r.biggest && r.biggest.volumeKg > 0 && <div>Größte Einheit: {r.biggest.session} mit {formatVolume(r.biggest.volumeKg, s.weightUnit)}.</div>}
          </>
        }
      />
    ))
  }
  add('rewards', 'var(--pink)', (
    <Big
      over="Verdient"
      value={`+${fmtInt(r.xp)} XP`}
      under={
        <>
          {r.quests > 0 && <div>{plural(r.quests, 'Quest', 'Quests')} erledigt</div>}
          {r.bosses > 0 && <div>{plural(r.bosses, 'Monats-Boss', 'Monats-Bosse')} besiegt</div>}
          {r.badges > 0 && <div>{plural(r.badges, 'neues Abzeichen', 'neue Abzeichen')}</div>}
        </>
      }
    />
  ))
  if (finds && (finds.treasures > 0 || finds.blocks > 0 || finds.sold > 0)) {
    const best = finds.best ? TREASURE_BY_ID[finds.best] : null
    add('mine', best ? TREASURE_RARITY[best.rarity].color : 'var(--orange)', (
      <>
        <div className="eyebrow story-over">{best ? 'Dein bester Fund' : 'Deine Mine'}</div>
        {best && (
          <motion.div className="story-find" initial={{ scale: 0.2, rotate: -140 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 13, delay: 0.15 }}>
            <TreasureIcon id={best.id} size={180} />
          </motion.div>
        )}
        <div className="story-value num">{best ? best.name : formatMoney(finds.sold)}</div>
        <div className="story-under">
          {best && <div style={{ color: 'var(--slide)', fontWeight: 700 }}>{TREASURE_RARITY[best.rarity].label}</div>}
          {finds.treasures > 0 && <div>{plural(finds.treasures, 'Schatz', 'Schätze')} gefunden</div>}
          {finds.blocks > 0 && <div>{fmtInt(finds.blocks)}-mal einen Riesenblock zerbrochen</div>}
          {finds.sold > 0 && <div>{best ? `Erz für ${formatMoney(finds.sold)} verkauft` : 'mit Erz verdient'}</div>}
        </div>
      </>
    ))
  }
  if (!running && r.previous.workouts > 0) add('compare', 'var(--lime)', <Compare r={r} s={s} />)
  add('card', 'var(--violet)', <ShareSlide card={card} name={`rueckblick-${kind}-${label.replace(/[^0-9A-Za-zäöüÄÖÜ]+/g, '-')}.png`} />)
  return out
}

/** Ein Rückblick als Bilderfolge zum Durchtippen. */
export function ReviewStory({ settings: s, profile }: { settings: Settings; profile: Profile }) {
  const nav = useNavigate()
  const params = useParams()
  const today = useToday()
  const data = useReviewData(today)
  const rewards = useRewardState(profile)
  const [i, setI] = useState(0)
  const kind = KINDS.find((k) => k === params.kind)
  const start = Number(params.start)
  const level = levelFromXp(profile.xp).level
  const review = useMemo(
    () => (data && kind && Number.isInteger(start) ? buildReview(data, periodOf(kind, start)) : null),
    [data, kind, start],
  )
  const running = !!review && review.period.end > today
  useEffect(() => {
    if (kind && kind !== 'year' && review && !running) void markReviewSeen(kind, review.period.start)
  }, [kind, review, running])

  const finds = useLiveQuery(
    async () => (review ? periodFinds(await db.treasures.toArray(), await db.hauls.toArray(), review.period) : undefined),
    [review],
  )

  if (!data) return null
  if (!kind || !review || review.workouts === 0 || !featureOpen(FEATURE[kind], level, profile.prestige)) return <Navigate to="/rueckblick" replace />

  const stats = [
    { label: review.workouts === 1 ? 'Workout' : 'Workouts', value: fmtInt(review.workouts) },
    { label: 'Trainingszeit', value: formatHours(review.minutes) },
    ...(review.volumeKg > 0 ? [{ label: 'bewegt', value: formatVolume(review.volumeKg, s.weightUnit) }] : []),
    ...(review.km > 0 ? [{ label: 'gelaufen', value: formatDistance(review.km, s.distanceUnit) }] : []),
    { label: review.records === 1 ? 'Rekord' : 'Rekorde', value: fmtInt(review.records) },
    { label: 'XP verdient', value: fmtInt(review.xp) },
    ...(review.badges > 0 ? [{ label: 'Abzeichen', value: fmtInt(review.badges) }] : []),
  ].slice(0, 6)
  const slides = buildSlides(review, s, running, {
    heading: REVIEW_NAME[kind],
    period: periodLabel(review.period),
    player: `${currentTitle(profile.title, level, rewards)} · ${profile.prestige ? `Prestige ${profile.prestige} · ` : ''}Level ${level}`,
    accent: activeTheme(profile.theme, rewards).color,
    stats,
    footer: finds?.best
      ? `Bester Fund: ${TREASURE_BY_ID[finds.best].name.replace(/\u00ad/g, '')}`
      : review.topExercise ? `Lieblingsübung: ${getExercise(review.topExercise.id).name}` : undefined,
  }, finds)
  const at = Math.min(i, slides.length - 1)
  const slide = slides[at]
  const last = at === slides.length - 1

  return (
    <div className="story" style={{ '--slide': slide.color } as React.CSSProperties}>
      <div className="story-top">
        <div className="steps" role="progressbar" aria-valuenow={at + 1} aria-valuemin={1} aria-valuemax={slides.length} aria-label="Seite im Rückblick">
          {slides.map((x, n) => <span key={x.id} className={n <= at ? 'done' : ''} />)}
        </div>
        <button className="icon-btn" aria-label="Rückblick schließen" onClick={() => nav('/rueckblick', { replace: true })}>✕</button>
      </div>
      <motion.div key={slide.id} className="story-body" aria-live="polite" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
        {slide.body}
      </motion.div>
      <div className="story-nav">
        <button className="btn-ghost" disabled={at === 0} onClick={() => setI(at - 1)}>Zurück</button>
        <button className="btn-primary" onClick={() => (last ? nav('/', { replace: true }) : setI(at + 1))}>{last ? 'Fertig' : 'Weiter'}</button>
      </div>
    </div>
  )
}
