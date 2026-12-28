import { useLiveQuery } from 'dexie-react-hooks'
import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { ACHIEVEMENTS, RARITY_COLOR, RARITY_LABEL } from '../../config/achievements'
import { ALMOST_THERE, SEASON, STATS, type StatId } from '../../config/balance'
import { describeItem } from '../../game/rewards'
import { loadStatPoints } from '../../db/history'
import { STAT_IDS, statValueExact } from '../../game/stats'
import { KIND_LABEL, questTitle } from '../../lib/questText'
import { getExercise } from '../../config/exercises'
import { useStock } from '../../db/mine'
import { ORE_BY_ID } from '../../config/mine'
import { saleLines } from '../../game/mine'
import { bodyMap } from '../../game/bodyMap'
import { shareFacts } from '../../game/shareCard'
import { oreImage } from '../../ui/mine/OreIcon'
import { ShareSheet } from '../../ui/ShareSheet'
import { badgeRank } from '../../ui/badgeCanvas'
import type { ShareContent } from '../../ui/shareImage'
import { formatMoney } from '../../game/money'
import { OreIcon } from '../../ui/mine/OreIcon'
import { useSale } from '../../ui/mine/useSale'
import { db } from '../../db/db'
import type { PrType, Settings, SetRecord, WorkoutRecord, XpSource } from '../../db/types'
import { useStreak, useToday } from '../../db/workouts'
import { levelFromXp } from '../../game/level'
import { CHEST_ORIGIN, CHESTS } from '../../config/engagement'
import { compareLoad } from '../../game/compare'
import { bestWeight, goalState } from '../../game/goals'
import { suggestNext } from '../../game/suggest'
import { lightWorkoutIds } from '../../db/insights'
import { useQuestSnapshot } from '../../db/history'
import { useSeason } from '../../db/seasons'
import { MonthBossFace, monthBossSeen, monthBossStyle } from '../../ui/MonthBossRow'
import { bossHp } from '../../game/season'
import { featureOpen } from '../../game/rewards'
import { shownPoints } from '../../lib/bossSeen'
import { BadgeArt, BadgeShow } from '../../ui/Badge'
import { BossHp } from '../../ui/BossStage'
import { bossImage } from '../../ui/bossCanvas'
import { TargetIcon } from '../../ui/GoalHit'
import { masteryOf, rankIndex } from '../../game/mastery'
import { ExerciseArt } from '../../ui/ExerciseArt'
import { setVolume, isEndurance } from '../../game/strength'
import { fmt, fmtInt, formatClock, formatDistance, formatVolume, formatWeight, stepInKg, toDisplayWeight } from '../../lib/format'
import { Celebration } from '../../ui/Celebration'

const SOURCE_LABEL: Record<XpSource, string> = {
  quest: 'Quests',
  set: 'Sätze',
  pr: 'Rekorde',
  workout: 'Workout abgeschlossen',
  streak: 'Streak-Bonus',
  comeback: 'Wiederkehrer-Bonus',
  prestigeBonus: 'Prestige-Bonus',
  prestige: 'Prestige-Neustart',
}
const PR_LABEL: Record<PrType, string> = {
  weight: 'Gewicht', oneRm: '1RM', reps: 'Wiederholungen', distance: 'Distanz', pace: 'Pace',
}

/** Anlass eines Sammelstücks (erster Teil seiner ID) */
const FIND_LABEL: Record<string, string> = {
  drop: 'Überraschungs-Fund', comeback: 'Willkommen zurück! Schön, dass du wieder da bist', stage: 'Saison-Belohnung',
}

const STAT_COLOR: Record<StatId, string> = {
  kraft: 'var(--lime)', ausdauer: 'var(--cyan)', beweglichkeit: 'var(--violet)', disziplin: 'var(--orange)',
}

/** Wie viel jeder Stat durch dieses Workout gewachsen ist (Anzeigewert, ein Nachkomma). */
async function statGains(d: typeof db, workoutId: number) {
  const total = await loadStatPoints(d)
  const mine = await loadStatPoints(d, workoutId)
  return STAT_IDS.map((id) => ({
    id,
    gain: statValueExact(id, total[id]) - statValueExact(id, Math.max(0, total[id] - mine[id])),
  })).filter((g) => g.gain >= 0.05)
}

function totals(w: WorkoutRecord, sets: SetRecord[]) {
  const working = sets.filter((x) => !x.warmup)
  return {
    sec: ((w.endedAt ?? Date.now()) - w.startedAt) / 1000,
    sets: working.filter((x) => !isEndurance(x)).length,
    volume: working.reduce((a, x) => a + setVolume(x.weightKg, x.reps), 0),
    km: working.reduce((a, x) => a + (x.distanceKm ?? 0), 0),
    cardio: working.reduce((a, x) => a + (x.distanceKm ? 0 : (x.durationSec ?? 0) / 60), 0),
  }
}

export function Summary({ settings: s }: { settings: Settings }) {
  const nav = useNavigate()
  const id = Number(useParams().id)
  const finish = useLocation().state as { xpBefore: number; xpAfter: number } | null
  const [levelUpSeen, setLevelUpSeen] = useState(false)
  const [share, setShare] = useState<ShareContent | null>(null)
  const streak = useStreak()
  const today = useToday()
  const stock = useStock(today)
  const season = useSeason(today)
  const monthBoss = useQuestSnapshot(today)?.boss
  /** Verleihung direkt nach dem Workout, danach auf Tippen */
  const [awards, setAwards] = useState(!!finish)
  const [awardAt, setAwardAt] = useState(0)
  const [openBadge, setOpenBadge] = useState<string | null>(null)
  const { sell, show } = useSale(s, today)

  const data = useLiveQuery(async () => {
    const w = await db.workouts.get(id)
    if (!w) return null
    const setsOf = (wid: number) => db.sets.where('workoutId').equals(wid).toArray()
    const before = await db.workouts.where('startedAt').below(w.startedAt).reverse().sortBy('startedAt')
    const prev = before.find((x) => x.counted && x.session === w.session)
    const mine = await setsOf(id)
    const all = await db.sets.toArray()
    const earlier = all.filter((x) => x.workoutId !== id && x.loggedAt < w.startedAt)
    const upto = [...earlier, ...mine]
    const exIds = [...new Set(mine.filter((x) => !x.warmup).map((x) => x.exerciseId))]
    // Nur solange es das jüngste Training der Übung ist, und nicht aus einer leichten Woche
    const light = (await lightWorkoutIds(db)).has(id)
    const newer = new Set(all.filter((x) => x.workoutId !== id && x.loggedAt >= w.startedAt && !x.warmup).map((x) => x.exerciseId))
    return {
      w,
      goalIds: light ? [] : exIds.filter((e) => !newer.has(e)),
      sets: mine,
      chests: await db.chests.where('workoutId').equals(id).toArray(),
      levelUps: exIds.map((e) => ({ e, from: masteryOf(e, earlier), to: masteryOf(e, upto) })).filter((m) => m.to.level > m.from.level),
      goalHits: (await db.goals.toArray())
        .filter((g) => g.createdAt <= (w.endedAt ?? Infinity))
        .map((g) => ({ g, a: goalState(g, bestWeight(earlier, g.exerciseId)), b: goalState(g, bestWeight(upto, g.exerciseId)) }))
        .filter((x) => x.b.reached > x.a.reached),
      log: await db.xpLog.where('workoutId').equals(id).toArray(),
      quests: await db.questLog.where('workoutId').equals(id).toArray(),
      badges: await db.achievements.where('workoutId').equals(id).toArray(),
      finds: await db.unlocks.where('workoutId').equals(id).toArray(),
      gains: await statGains(db, id),
      profile: await db.profile.get('main'),
      haul: await db.hauls.get(id),
      prev: prev ? totals(prev, await setsOf(prev.id!)) : null,
    }
  }, [id])
  if (!data) return null

  const { w, sets, log, prev, profile, quests, badges, finds, gains, chests, levelUps, goalHits, haul, goalIds } = data
  const now = totals(w, sets)
  const nextGoals = goalIds.flatMap((e) => {
    const x = getExercise(e)
    const mine = sets.filter((y) => y.exerciseId === e && !y.warmup)
    const next = suggestNext(mine, x.type, s.goal, stepInKg(x.stepKg, s.weightUnit), x.timed)
    if (!next) return []
    const top = Math.max(...mine.map((y) => y.weightKg))
    const reps = mine.filter((y) => y.weightKg === top).map((y) => y.reps)
    const more = next.reps - Math.min(...reps)
    const plain = next.weightKg === 0
    return [{
      e, name: x.name, kind: next.kind,
      today: `${plain ? '' : `${x.bodyKg ? '+' : ''}${formatWeight(top, s.weightUnit)} · `}${reps.slice(0, 5).join(' ')}${x.timed ? ' s' : plain ? ' Wdh.' : ''}`,
      value: plain ? String(next.reps) : `${x.bodyKg ? '+' : ''}${fmt(toDisplayWeight(next.weightKg, s.weightUnit))}`,
      unit: plain ? (x.timed ? 's' : 'Wdh.') : `${s.weightUnit} × ${next.reps}${x.timed ? ' s' : ''}`,
      chip: next.kind === 'more-weight' ? 'Mehr Gewicht'
        : next.kind === 'more-reps' && more > 0 ? `${more} ${x.timed ? 'Sekunden' : more === 1 ? 'Wiederholung' : 'Wiederholungen'} mehr`
        : next.kind === 'less-weight' ? 'Etwas leichter, dafür sauber' : 'Niveau halten',
    }]
  })
  const goalsDone = new Set(sets.filter((x) => x.goal).map((x) => x.exerciseId)).size
  const xpToday = log.reduce((a, e) => a + e.amount, 0)
  const bySource = (Object.keys(SOURCE_LABEL) as XpSource[])
    .map((k) => ({ k, xp: log.filter((e) => e.source === k).reduce((a, e) => a + e.amount, 0) }))
    .filter((x) => x.xp > 0)
  const totalXp = profile?.xp ?? 0
  const lv = levelFromXp(totalXp)
  const start = levelFromXp(Math.max(0, totalXp - xpToday))
  const records = sets.filter((x) => x.prs?.length)
  const recordRows = [...new Set(records.map((r) => r.exerciseId))].map((e) => ({
    e,
    types: [...new Set(records.filter((r) => r.exerciseId === e).flatMap((r) => r.prs!))],
  }))
  const liftedNote = compareLoad(now.volume)?.text
  const leveledOnFinish = finish && levelFromXp(finish.xpAfter).level > levelFromXp(finish.xpBefore).level

  // Das wertvollste neue Abzeichen zuletzt. Mehr als drei Verleihungen am Stück wären zu viel.
  const newBadges = badges.flatMap((b) => ACHIEVEMENTS.filter((a) => a.id === b.id)).sort((x, y) => badgeRank(x.rarity) - badgeRank(y.rarity))
  const ceremony = newBadges.slice(-3)
  const showing = openBadge ? newBadges.find((b) => b.id === openBadge) : awards && (!leveledOnFinish || levelUpSeen) ? ceremony[awardAt] : undefined
  const closeBadge = () => {
    if (openBadge) return setOpenBadge(null)
    if (awardAt + 1 < ceremony.length) return setAwardAt(awardAt + 1)
    setAwards(false)
    nav('.', { replace: true, state: null })
  }
  const seen = season ? shownPoints(season.info.index, season.points) : 0
  const bossOpen = season && season.points > seen && featureOpen('seasons', lv.level, profile?.prestige)
  const month = monthBoss ? monthBossSeen(monthBoss) : null

  const openShare = () => {
    const done = sets.filter((x) => !x.warmup)
    const ids = [...new Set(done.map((x) => x.exerciseId))]
    const best = recordRows[0]
    const top = best ? Math.max(0, ...records.filter((r) => r.exerciseId === best.e).map((r) => r.weightKg ?? 0)) : 0
    setShare({
      date: new Date(w.startedAt).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' }),
      session: w.session,
      facts: shareFacts({ volumeKg: now.volume, km: now.km, cardioMin: now.cardio, sets: now.sets, seconds: now.sec, streakDays: streak?.days ?? 0 }, s.weightUnit, s.distanceUnit),
      body: s.figure ?? 'm',
      figure: bodyMap(ids, (id) => done.filter((x) => x.exerciseId === id).length),
      record: best ? `${getExercise(best.e).name}${top > 0 ? ` ${formatWeight(top, s.weightUnit)}` : ''}` : undefined,
      ores: haul && stock ? saleLines(haul.ores, stock.mult, stock.furnace).slice(-3).reverse().map((l) => oreImage(l.ore.id)) : [],
    })
  }

  const compare = (cur: number, old: number, f: (n: number) => string) => {
    const d = cur - old
    const pct = old > 0 ? Math.round((d / old) * 100) : 0
    if (Math.abs(pct) < 1) return <span className="muted">wie zuvor</span>
    return (
      <span style={{ color: d > 0 ? 'var(--lime)' : 'var(--muted)' }}>
        {d > 0 ? '+' : '−'}{f(Math.abs(d))}
      </span>
    )
  }

  return (
    <div className="app">
      <div>
        <div className="eyebrow">Workout geschafft</div>
        <h1>{w.session}</h1>
      </div>

      {haul && stock && (
        <motion.section className="card store full" aria-label="Deine Ausbeute" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="card-row"><span className="eyebrow">Deine Ausbeute</span><span className="store-value num">{formatMoney(haul.soldFor ?? saleLines(haul.ores, stock.mult, stock.furnace).reduce((a, l) => a + l.value, 0))}</span></div>
          <div className="ore-row">
            {saleLines(haul.ores, stock.mult, stock.furnace).reverse().map((l, i) => (
              <motion.span key={l.ore.id} className="ore-chip" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.25 + i * 0.12, type: 'spring', stiffness: 320, damping: 14 }}>
                <OreIcon id={l.ore.id} size={62} /><b className="num">{formatMoney(l.count, 1)}</b><small>{l.ore.name}</small>
              </motion.span>
            ))}
          </div>
          {haul.soldFor == null
            ? <button className="btn-primary gold" onClick={() => void sell()}>Alles verkaufen</button>
            : <button className="btn-ghost" onClick={() => nav('/mine')}>Zur Mine</button>}
        </motion.section>
      )}
      {haul?.block && (
        <div className="preview">Riesenblock zerbrochen! Extra dabei: {Object.entries(haul.block).map(([id, n]) => `${formatMoney(n)} ${ORE_BY_ID[id]?.name}`).join(', ')}.</div>
      )}
      {!haul && w.counted && <div className="preview">Das war mehr als dein Wochenplan. Dafür gibt es nur bei Cardio Erz. Erholung bringt dich weiter.</div>}

      {nextGoals.length > 0 && (
        <section className="next-goals" aria-label="Dein Ziel fürs nächste Mal">
          <h2>Dein Ziel fürs nächste Mal</h2>
          {goalsDone > 0 && <p className="goals-done"><TargetIcon size={18} /> Heute {goalsDone === 1 ? 'ein Ziel' : `${goalsDone} Ziele`} geschafft</p>}
          {nextGoals.map((g, i) => (
            <motion.div key={g.e} className={`next-goal ${g.kind}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.07 }}>
              <span className="who"><strong>{g.name}</strong><small>Heute {g.today}</small></span>
              <span className="new"><b className="num">{g.value}</b> <small>{g.unit}</small></span>
              <span className="next-how">{g.chip}</span>
            </motion.div>
          ))}
          <p className="muted">Kein guter Tag? Kein Problem, dann passt sich das Ziel an.</p>
        </section>
      )}

      <motion.section className="card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="card-row">
          <span className="num xp-today">+{fmtInt(xpToday)} XP</span>
          <span className="num" style={{ color: 'var(--violet)', fontWeight: 700 }}>
            {lv.level > start.level ? `Level ${start.level} → ${lv.level}` : `Level ${lv.level}`}
          </span>
        </div>
        <div className="bar xp" style={{ margin: '12px 0 10px' }}>
          <motion.div
            initial={{ width: `${lv.level > start.level ? 0 : start.progress * 100}%` }}
            animate={{ width: `${lv.progress * 100}%` }}
            transition={{ duration: 1, delay: 0.3, ease: 'easeOut' }}
          />
        </div>
        <div className={lv.progress >= ALMOST_THERE ? 'almost' : 'muted'}>
          {lv.isMax
            ? 'Maximales Level erreicht'
            : `${lv.progress >= ALMOST_THERE ? 'Fast geschafft: noch' : 'Noch'} ${fmtInt(lv.xpRemaining)} XP bis Level ${lv.level + 1}`}
        </div>
        <div className="xp-lines">
          {bySource.map(({ k, xp }) => (
            <div className="card-row" key={k}>
              <span className="muted">{SOURCE_LABEL[k]}</span>
              <span className="num">+{fmtInt(xp)}</span>
            </div>
          ))}
        </div>
        {!w.counted && <div className="muted">Kurze Einheit: Ab 3 Arbeitssätzen oder 10 Minuten Laufen zählt sie für Streak und Abschluss-Bonus.</div>}
      </motion.section>

      {quests.length > 0 && (
        <section className="card" aria-label="Erledigte Quests">
          <div className="eyebrow">Quests erledigt</div>
          {quests.map((q, i) => (
            <div className="card-row quest-done" key={q.id}>
              <div style={{ minWidth: 0 }}>
                <div className="muted" style={{ fontSize: 12 }}>{KIND_LABEL[q.kind]}</div>
                <strong>{questTitle(q, s)}</strong>
              </div>
              <motion.span
                className={`stamp ${q.kind === 'boss' ? 'boss' : ''}`}
                initial={{ scale: 3, opacity: 0, rotate: -24 }}
                animate={{ scale: 1, opacity: 1, rotate: -8 }}
                transition={{ delay: 0.5 + i * 0.35, type: 'spring', stiffness: 420, damping: 16 }}
              >
                {q.kind === 'season' ? `+${SEASON.questPoints} Punkte` : `+${q.xp} XP`}
              </motion.span>
            </div>
          ))}
        </section>
      )}

      {finds.length > 0 && (
        <section className="card" aria-label="Gefunden">
          <div className="eyebrow" style={{ color: 'var(--orange)' }}>Für deine Sammlung</div>
          {finds.map((f, i) => {
            const item = describeItem(f.item)
            return (
              <motion.div
                key={f.id}
                className="new-badge"
                style={{ '--rarity': 'var(--orange)' } as React.CSSProperties}
                initial={{ opacity: 0, rotateX: 90 }}
                animate={{ opacity: 1, rotateX: 0 }}
                transition={{ delay: 0.6 + i * 0.3, type: 'spring', stiffness: 220, damping: 18 }}
              >
                <span aria-hidden="true">◆</span>
                <div>
                  <strong>{f.item === 'freeze' ? item.name : `${item.kind} ${item.name}`}</strong>
                  <div className="muted" style={{ fontSize: 13 }}>
                    {FIND_LABEL[f.id.split(':')[0]]}{f.item === 'freeze' ? `. ${item.kind}.` : ''}
                  </div>
                </div>
              </motion.div>
            )
          })}
          {finds.some((f) => f.item !== 'freeze' && !f.item.startsWith('badge:')) && (
            <button className="btn-ghost small" style={{ marginTop: 12 }} onClick={() => nav('/sammlung')}>Ausprobieren</button>
          )}
        </section>
      )}

      {chests.map((chest) => (
        <motion.section key={chest.id} className="card spin-note" aria-label="Kiste" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
          <div className="eyebrow" style={{ color: 'var(--orange)' }}>{chest.origin ? CHEST_ORIGIN[chest.origin].label : 'Rekord-Kiste'}</div>
          <strong>{CHESTS.tiers[chest.tier].name} verdient</strong>
          <div className="muted" style={{ fontSize: 13 }}>
            {chest.origin ? CHEST_ORIGIN[chest.origin].text : `Neue Bestleistung bei ${getExercise(chest.exerciseId).name}`}
          </div>
          <button className="btn-ghost small" style={{ marginTop: 10 }} onClick={() => nav('/truhen')}>Öffnen</button>
        </motion.section>
      ))}

      {monthBoss && month && month.fresh > 0 && (
        <motion.section className="card boss-call" aria-label="Monats-Boss" style={monthBossStyle(monthBoss)} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
          <div className="boss-row season-boss">
            <MonthBossFace boss={monthBoss} hp={month.hp} top={<span className="eyebrow" style={{ color: 'var(--season)' }}>Dein Training trifft</span>}>
              <span className="boss-fresh">Hieb bereit: −{month.fresh} %</span>
            </MonthBossFace>
          </div>
          <button className="btn-ghost" onClick={() => nav('/monatsboss')}>Zuschlagen</button>
        </motion.section>
      )}

      {bossOpen && (
        <motion.section className="card boss-call" aria-label="Saison-Boss" style={{ '--season': season.info.def.color } as React.CSSProperties} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
          <div className="boss-row season-boss">
            <img className="boss-face" src={bossImage(season.info.def.id, bossHp(seen, season.goal))} width={104} height={104} alt="" />
            <span className="boss-info">
              <span className="eyebrow" style={{ color: 'var(--season)' }}>Dein Training trifft</span>
              <span className="boss-name">{season.info.def.boss}</span>
              <BossHp value={bossHp(seen, season.goal)} label="Leben des Saison-Bosses" />
              <span className="boss-fresh">Hieb bereit: −{fmtInt(season.points - seen)}</span>
            </span>
          </div>
          <button className="btn-ghost" onClick={() => nav('/saison')}>Zuschlagen</button>
        </motion.section>
      )}

      {goalHits.length > 0 && (
        <section className="card" aria-label="Ziel-Etappen">
          <div className="eyebrow" style={{ color: 'var(--cyan)' }}>Ziel-Etappe erreicht</div>
          {goalHits.map(({ g, b }) => (
            <div className="card-row" key={g.id} style={{ marginTop: 8 }}>
              <strong>{getExercise(g.exerciseId).name}</strong>
              <span className="num">{b.done ? 'Ziel geschafft!' : `${formatWeight(b.marks[b.reached - 1], s.weightUnit)} · Etappe ${b.reached}/${b.marks.length}`}</span>
            </div>
          ))}
        </section>
      )}

      {levelUps.length > 0 && (
        <section className="card" aria-label="Meisterschaft">
          <div className="eyebrow" style={{ color: 'var(--lime)' }}>Meisterschaft</div>
          {levelUps.map(({ e, to }) => (
            <div className="card-row" key={e} style={{ marginTop: 8 }}>
              <span className="mastery-name"><ExerciseArt id={e} rank={rankIndex(to.level)} size={44} /><strong>{getExercise(e).name}</strong></span>
              <span className="mastery-level">Stufe {to.level}{to.tier ? ` · ${to.tier}` : ''}</span>
            </div>
          ))}
        </section>
      )}

      {badges.length > 0 && (
        <section className="card" aria-label="Neue Abzeichen">
          <div className="eyebrow" style={{ color: 'var(--violet)' }}>Neue Abzeichen</div>
          <div className="badge-row">
            {[...newBadges].reverse().map((def, i) => (
              <motion.button
                key={def.id}
                className="badge-tile"
                style={{ '--rarity': RARITY_COLOR[def.rarity] } as React.CSSProperties}
                aria-label={`${def.name}, ${RARITY_LABEL[def.rarity]}. ${def.text} Ansehen`}
                onClick={() => setOpenBadge(def.id)}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 + i * 0.12, type: 'spring', stiffness: 300, damping: 18 }}
              >
                <BadgeArt id={def.id} size={104} />
                <span>{def.name}</span>
                <small>{RARITY_LABEL[def.rarity]}</small>
              </motion.button>
            ))}
          </div>
        </section>
      )}

      {gains.length > 0 && (
        <section className="card" aria-label="Stat-Zuwachs">
          <div className="eyebrow">Stats</div>
          <div className="gains">
            {gains.map((g) => (
              <div key={g.id}>
                <span className="muted" style={{ fontSize: 13 }}>{STATS[g.id].label}</span>
                <div className="num" style={{ color: STAT_COLOR[g.id], fontSize: 24 }}>+{fmt(Math.round(g.gain * 10) / 10)}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {recordRows.length > 0 && (
        <section className="card">
          <div className="eyebrow" style={{ color: 'var(--lime)' }}>Neue Rekorde</div>
          {recordRows.map(({ e, types }) => (
            <div className="card-row" key={e} style={{ marginTop: 8 }}>
              <strong>{getExercise(e).name}</strong>
              <span className="muted" style={{ textAlign: 'right' }}>{types.map((t) => PR_LABEL[t]).join(', ')}</span>
            </div>
          ))}
        </section>
      )}

      <section className="card">
        <div className="eyebrow">{prev ? `Vergleich zur letzten Einheit „${w.session}“` : 'Diese Einheit'}</div>
        <div className="compare">
          <span className="muted">Dauer</span>
          <span className="num">{formatClock(now.sec)}</span>
          <span />
          {now.sets > 0 && (
            <>
              <span className="muted">Sätze</span>
              <span className="num">{now.sets}</span>
              {prev ? compare(now.sets, prev.sets, fmt) : <span />}
              <span className="muted">Volumen</span>
              <span className="num">{formatVolume(now.volume, s.weightUnit)}</span>
              {prev ? compare(now.volume, prev.volume, (n) => formatVolume(n, s.weightUnit)) : <span />}
            </>
          )}
          {now.km > 0 && (
            <>
              <span className="muted">Distanz</span>
              <span className="num">{formatDistance(now.km, s.distanceUnit)}</span>
              {prev ? compare(now.km, prev.km, (n) => formatDistance(n, s.distanceUnit)) : <span />}
            </>
          )}
          {now.cardio > 0 && (
            <>
              <span className="muted">Cardio</span>
              <span className="num">{Math.round(now.cardio)} min</span>
              {prev ? compare(now.cardio, prev.cardio, (n) => `${Math.round(n)} min`) : <span />}
            </>
          )}
        </div>
        {!prev && <div className="muted">Beim nächsten Mal siehst du hier den Vergleich.</div>}
        {liftedNote && <div className="compare-note">{liftedNote}</div>}
      </section>

      {streak && (
        <section className="card card-row">
          <span className="muted">Streak</span>
          <strong className="num" style={{ color: 'var(--orange)' }}>
            {streak.days} {streak.days === 1 ? 'Tag' : 'Tage'} · {streak.freezes} {streak.freezes === 1 ? 'Freeze' : 'Freezes'}
          </strong>
        </section>
      )}

      {sets.some((x) => !x.warmup) && <button className="btn-ghost" onClick={openShare}>Als Bild speichern oder teilen</button>}

      <div className="footer-actions">
        <button className="btn-primary" onClick={() => nav('/', { replace: true })}>Zum Dashboard</button>
      </div>

      {show}
      <AnimatePresence>
        {showing && <BadgeShow key={showing.id} def={showing} settings={s} onClose={closeBadge} />}
      </AnimatePresence>
      <ShareSheet content={share} onClose={() => setShare(null)} />
      <AnimatePresence>
        {leveledOnFinish && !levelUpSeen && (
          <Celebration
            settings={s}
            data={{ xpBefore: finish.xpBefore, xpAfter: finish.xpAfter }}
            onClose={() => {
              setLevelUpSeen(true)
              nav('.', { replace: true, state: null })
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
