import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { BOSSES } from '../config/balance'
import { MONTH_BOSS_LOOK, MONTH_TROPHY, monthBossImageId } from '../config/bosses'
import { getExercise } from '../config/exercises'
import { TREASURE_BY_ID, TREASURE_RARITY } from '../config/mine'
import { db } from '../db/db'
import { useMastery } from '../db/engagement'
import { formatMoney } from '../game/money'
import { TreasureIcon } from '../ui/mine/TreasureIcon'
import { useReviewData } from '../db/seasons'
import { markReviewSeen, useRewardState } from '../db/settings'
import type { Profile, Settings } from '../db/types'
import { useToday } from '../db/workouts'
import { levelFromXp } from '../game/level'
import { rankIndex } from '../game/mastery'
import { buildReview, periodFinds, periodOf, periodsWithTraining, weightComparison, type PeriodFinds, type PeriodKind, type Review } from '../game/review'
import { activeTheme, currentTitle, featureLevel, featureOpen } from '../game/rewards'
import { dateOfDay, dayNumber, weekdayOf } from '../lib/date'
import { fx, fxTick } from '../lib/fxSound'
import { fmtInt, formatDistance, formatVolume } from '../lib/format'
import { BEFORE, REVIEW_NAME, WEEKDAYS, formatHours, periodLabel } from '../lib/reviewText'
import { renderCard, shareImage, type CardData } from '../lib/shareCard'
import { bodyMap } from '../game/bodyMap'
import { BodyPicture } from '../ui/BodyPicture'
import { sparks, type Sparks } from '../ui/fxCanvas'

const FEATURE = { week: 'weekly-review', month: 'monthly-review', year: 'year-review' } as const
const KINDS: PeriodKind[] = ['week', 'month', 'year']
const MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']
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
  /** #rrggbb, auch für die Zeichenfläche */
  color: string
  body: ReactNode
  /** Ton nach dem Aufblättern; Seiten mit hochzählender Zahl klingen am Ende des Zählens */
  quiet?: boolean
}

const delay = (s: number) => ({ '--d': s }) as React.CSSProperties
const asset = (path: string) => `${import.meta.env.BASE_URL}${path}.webp`
const isStill = () => document.documentElement.classList.contains('reduce-motion')

/** Zahl, die hochzählt und am Ende aufblitzt. */
function CountUp({ to, format, sound, onDone }: { to: number; format: (n: number) => string; sound: boolean; onDone: (el: HTMLElement) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const latest = useRef({ to, format, sound, onDone })
  useEffect(() => { latest.current = { to, format, sound, onDone } })
  useEffect(() => {
    if (isStill()) return
    let frame = 0, last = 0, done = false
    const start = performance.now()
    const finish = () => {
      const el = ref.current
      if (done || !el) return
      done = true
      el.textContent = latest.current.format(latest.current.to)
      fx(latest.current.sound, 'reveal')
      latest.current.onDone(el)
    }
    const step = (t: number) => {
      if (done || !ref.current) return
      const k = Math.min(1, (t - start) / 1300), eased = 1 - (1 - k) ** 3
      if (k >= 1) return finish()
      const { to, format } = latest.current
      ref.current!.textContent = format(Number.isInteger(to) ? Math.round(to * eased) : to * eased)
      if (t - last > 70) { last = t; fxTick(latest.current.sound, eased) }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    // Falls das Gerät keine Bilder zeichnet, steht die Zahl trotzdem da
    const fallback = setTimeout(finish, 1600)
    return () => { done = true; cancelAnimationFrame(frame); clearTimeout(fallback) }
  }, [])
  return <div className="story-value num" ref={ref}>{format(to)}</div>
}

const Over = ({ children }: { children: ReactNode }) => <div className="eyebrow story-over">{children}</div>
const Hero = ({ src }: { src: string }) => <img className="story-hero" src={src} alt="" />
const Pill = ({ children, at = 0.4 }: { children: ReactNode; at?: number }) => <div className="story-pill" style={delay(at)}>{children}</div>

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
  const now = r.period.kind === 'week' ? 'Diese Woche' : periodLabel(r.period).split(' ')[0]
  return (
    <>
      <Over>Im Vergleich</Over>
      <div className="story-compare">
        {rows.filter((x) => x.now > 0 || x.old > 0).map((x, i) => (
          <div key={x.label} style={delay(i * 0.12)}>
            <p>
              <span>{x.label}</span>
              <span className="num" style={x.now > x.old ? { color: 'var(--slide)' } : undefined}>{x.f(x.now)}{x.now > x.old ? ' ↑' : ''}</span>
            </p>
            <i style={{ width: `${(x.old / Math.max(x.now, x.old)) * 100}%` }} />
            <i className="now" style={{ width: `${(x.now / Math.max(x.now, x.old)) * 100}%` }} />
            <span className="sr-only">{BEFORE[r.period.kind]}: {x.f(x.old)}</span>
          </div>
        ))}
      </div>
      <div className="story-under">Grau: {BEFORE[r.period.kind]}. Farbig: {now}.</div>
    </>
  )
}

/** Trainierte Tage als Kalender (Woche, Monat) oder Monate (Jahr). */
function Days({ period, trained }: { period: Review['period']; trained: ReadonlySet<number> }) {
  const year = period.kind === 'year'
  const cells = year
    ? Array.from({ length: 12 }, (_, m) => ({ label: MONTHS_SHORT[m], on: [...trained].some((d) => dateOfDay(d).getMonth() === m) }))
    : Array.from({ length: period.end - period.start }, (_, i) => ({ label: period.kind === 'week' ? WEEKDAYS[i].slice(0, 2) : String(i + 1), on: trained.has(period.start + i) }))
  let n = 0
  return (
    <div className={`story-cal ${year ? 'year' : ''}`} aria-hidden="true">
      {period.kind === 'month' && Array.from({ length: weekdayOf(period.start) }, (_, i) => <span key={`x${i}`} />)}
      {cells.map((c, i) => <b key={i} className={c.on ? 'on' : ''} style={c.on ? delay(0.4 + Math.min(n++, 20) * 0.08) : undefined}>{c.label}</b>)}
    </div>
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

interface Extras {
  trained: ReadonlySet<number>
  /** Rekorde je Übung, häufigste zuerst */
  records: { id: string; count: number; rank: number }[]
  badges: string[]
  topRank: number
  burst: (el: HTMLElement) => void
}

function buildSlides(r: Review, s: Settings, running: boolean, card: CardData, finds: PeriodFinds | undefined, x: Extras): Slide[] {
  const { kind } = r.period
  const label = periodLabel(r.period)
  const out: Slide[] = []
  const add = (id: string, color: string, body: ReactNode, quiet?: boolean) => out.push({ id, color, body, quiet })
  const count = (to: number, format: (n: number) => string) => <CountUp to={to} format={format} sound={s.sound} onDone={x.burst} />

  add('start', '#8d6bff', (
    <>
      <Hero src={asset('abzeichen/w25')} />
      <Over>{REVIEW_NAME[kind]}</Over>
      <div className="story-title">{label}</div>
      <div className="story-under">{running ? 'Ein Zwischenstand, es geht noch weiter.' : 'Schauen wir, was du geschafft hast.'}</div>
    </>
  ))
  add('workouts', '#35d6ee', (
    <>
      <Over>Trainiert</Over>
      {count(r.workouts, (n) => plural(n, 'Workout', 'Workouts'))}
      <Days period={r.period} trained={x.trained} />
      <div className="story-under">
        {formatHours(r.minutes)} nur für dich.
        {!running && r.planned > 0 && r.workouts >= r.planned && <div className="almost">Plan komplett erfüllt!</div>}
      </div>
    </>
  ), true)
  if (r.volumeKg > 0) {
    const cmp = weightComparison(r.volumeKg)
    add('volume', '#c6ff3d', (
      <>
        <Over>Bewegt</Over>
        <Hero src={asset('abzeichen/v100')} />
        {count(r.volumeKg, (n) => formatVolume(n, s.weightUnit))}
        {cmp ? <><div className="story-under">Das ist</div><Pill at={1.5}>{cmp}</Pill></> : <div className="story-under">In {plural(r.sets, 'Arbeitssatz', 'Arbeitssätzen')}.</div>}
      </>
    ), true)
  }
  if (r.km > 0) {
    add('km', '#4db8ff', (
      <>
        <Over>Gelaufen</Over>
        <Hero src={asset('abzeichen/k50')} />
        {count(r.km, (n) => formatDistance(n, s.distanceUnit))}
        <div className="story-under">Jeder Kilometer zählt für deine Ausdauer.</div>
      </>
    ), true)
  }
  if (r.records > 0) {
    add('records', '#ff9d42', (
      <>
        <Over>Neue Bestwerte</Over>
        {count(r.records, (n) => plural(n, 'Rekord', 'Rekorde'))}
        <div className="story-records">
          {x.records.slice(0, 3).map((e, i) => (
            <div key={e.id} style={delay(0.4 + i * 0.25)}>
              <strong>{getExercise(e.id).name}</strong>
              <em className="num">{e.count}×</em>
            </div>
          ))}
        </div>
      </>
    ), true)
  }
  if (r.topExercise) {
    add('top', '#9d6bff', (
      <>
        <Over>Deine Lieblingsübung</Over>
        <span className="story-body-pic"><BodyPicture map={bodyMap([r.topExercise.id])} figure={s.figure} width={480} /></span>
        <div className="story-title">{getExercise(r.topExercise.id).name}</div>
        <div className="story-under">
          {fmtInt(r.topExercise.sets)}-mal eingetragen.
          {r.topWeekday !== null && <div>Dein stärkster Tag: {WEEKDAYS[r.topWeekday]}.</div>}
        </div>
        {r.biggest && r.biggest.volumeKg > 0 && <Pill at={0.6}>Größte Einheit: {formatVolume(r.biggest.volumeKg, s.weightUnit)}</Pill>}
      </>
    ))
  }
  if (r.bosses > 0) {
    const month = dateOfDay(r.period.start).getMonth()
    add('boss', kind === 'month' ? MONTH_BOSS_LOOK[month].color : '#ff5a36', (
      <>
        <Over>Monats-Boss</Over>
        <Hero src={kind === 'month' ? asset(`bosse/${monthBossImageId(month)}-0`) : asset(MONTH_TROPHY)} />
        <div className="story-title">{kind === 'month' ? BOSSES[month] : plural(r.bosses, 'Monats-Boss', 'Monats-Bosse')}</div>
        <div className="story-under">{kind === 'month' ? 'Du hast ihn zu Fall gebracht.' : 'Zu Fall gebracht.'}</div>
        <Pill at={0.9}>Besiegt!</Pill>
      </>
    ))
  }
  if (finds && (finds.treasures > 0 || finds.blocks > 0 || finds.sold > 0)) {
    const best = finds.best ? TREASURE_BY_ID[finds.best] : null
    add('mine', best ? TREASURE_RARITY[best.rarity].color : '#ff9d42', (
      <>
        <Over>{best ? 'Dein bester Fund' : 'Deine Mine'}</Over>
        {best && (
          <motion.div className="story-find" initial={{ scale: 0.2, rotate: -140 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 13, delay: 0.15 }}>
            <TreasureIcon id={best.id} size={180} />
          </motion.div>
        )}
        <div className={best ? 'story-title' : 'story-value num'}>{best ? best.name : finds.sold > 0 ? formatMoney(finds.sold) : plural(finds.blocks, 'Block', 'Blöcke')}</div>
        {best && <Pill at={0.4}>{TREASURE_RARITY[best.rarity].label}</Pill>}
        <div className="story-under">
          {finds.treasures > 0 && <div>{plural(finds.treasures, 'Schatz', 'Schätze')} gefunden</div>}
          {finds.blocks > 0 && <div>{fmtInt(finds.blocks)}-mal einen Riesenblock zerbrochen</div>}
          {finds.sold > 0 && <div>{best ? `Erz für ${formatMoney(finds.sold)} verkauft` : 'mit Erz verdient'}</div>}
        </div>
      </>
    ))
  }
  add('rewards', '#ffc933', (
    <>
      <Over>Verdient</Over>
      {count(r.xp, (n) => `+${fmtInt(n)} XP`)}
      {x.badges.length > 0 && (
        <div className="story-badges">
          {x.badges.slice(0, 3).map((id, i) => <img key={id} src={asset(`abzeichen/${id}`)} alt="" style={delay(0.6 + i * 0.2)} />)}
        </div>
      )}
      <div className="story-under">
        {r.quests > 0 && <div>{plural(r.quests, 'Quest', 'Quests')} erledigt</div>}
        {r.badges > 0 && <div>{plural(r.badges, 'neues Abzeichen', 'neue Abzeichen')}</div>}
      </div>
    </>
  ), true)
  if (!running && r.previous.workouts > 0) add('compare', '#4de0a8', <Compare r={r} s={s} />)
  add('card', '#9d6bff', <ShareSlide card={card} name={`rueckblick-${kind}-${label.replace(/[^0-9A-Za-zäöüÄÖÜ]+/g, '-')}.png`} />)
  return out
}

function Backdrop({ show, color }: { show: React.RefObject<Sparks | null>; color: string }) {
  useEffect(() => { show.current?.ambient(color, 0.42) })
  return null
}

function SlideSound({ on }: { on: boolean }) {
  useEffect(() => {
    if (!on) return
    const t = setTimeout(() => fx(true, 'reveal'), 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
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

  const badges = useLiveQuery(
    async () => (review ? (await db.achievements.toArray()).filter((a) => dayNumber(a.unlockedAt) >= review.period.start && dayNumber(a.unlockedAt) < review.period.end).map((a) => a.id) : []),
    [review],
  )
  const mastery = useMastery()
  const canvas = useRef<HTMLCanvasElement>(null)
  const show = useRef<Sparks | null>(null)

  const loaded = !!data
  useEffect(() => {
    if (!loaded || isStill() || !canvas.current) return
    show.current = sparks(canvas.current)
    return () => { show.current?.stop(); show.current = null }
  }, [loaded])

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
  }, finds, {
    trained: new Set(data.workouts.filter((w) => w.counted && w.day >= review.period.start && w.day < review.period.end).map((w) => w.day)),
    records: review.recordExercises.map((id) => ({
      id,
      count: data.workouts.filter((w) => w.counted && w.day >= review.period.start && w.day < review.period.end).reduce((n, w) => n + w.records.filter((x) => x === id).length, 0),
      rank: rankIndex(mastery?.find((m) => m.exerciseId === id)?.level ?? 0),
    })),
    badges: badges ?? [],
    topRank: rankIndex(mastery?.find((m) => m.exerciseId === review.topExercise?.id)?.level ?? 0),
    burst: (el) => {
      const b = el.getBoundingClientRect()
      show.current?.burst(b.left + b.width / 2, b.top + b.height / 2, [getComputedStyle(el).getPropertyValue('--slide').trim() || '#8d6bff', '#ffffff'], 70)
    },
  })
  const at = Math.min(i, slides.length - 1)
  const slide = slides[at]
  const last = at === slides.length - 1

  const go = (n: number) => {
    if (n < 0 || n >= slides.length) return
    fx(s.sound, 'whoosh')
    setI(n)
  }

  return (
    <div className="story" style={{ '--slide': slide.color } as React.CSSProperties}>
      <canvas ref={canvas} aria-hidden="true" />
      <Backdrop show={show} color={slide.color} />
      <SlideSound key={`ton-${slide.id}`} on={s.sound && at > 0 && !slide.quiet} />
      <div className="story-top">
        <div className="steps" role="progressbar" aria-valuenow={at + 1} aria-valuemin={1} aria-valuemax={slides.length} aria-label="Seite im Rückblick">
          {slides.map((x, n) => <span key={x.id} className={n <= at ? 'done' : ''} />)}
        </div>
        <button className="icon-btn" aria-label="Rückblick schließen" onClick={() => nav('/rueckblick', { replace: true })}>✕</button>
      </div>
      <div
        key={slide.id}
        className="story-body"
        aria-live="polite"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('button')) return
          go(e.clientX < window.innerWidth * 0.3 ? at - 1 : at + 1)
        }}
      >
        {slide.body}
      </div>
      <div className="story-nav">
        <button className="btn-ghost" disabled={at === 0} onClick={() => go(at - 1)}>Zurück</button>
        <button className="btn-primary" onClick={() => (last ? nav('/', { replace: true }) : go(at + 1))}>{last ? 'Fertig' : 'Weiter'}</button>
      </div>
    </div>
  )
}
