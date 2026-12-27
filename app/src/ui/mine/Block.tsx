import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { BLOCK, ORES } from '../../config/mine'
import { blockStage } from '../../game/mine'
import { mineSound, warm } from '../../lib/mineSound'

const url = (name: string) => `${import.meta.env.BASE_URL}block/${name}.webp`
const stageImg = (tier: number, stage: number) => url(`o${tier}-${stage}`)
const shardImg = (tier: number, v: number) => url(`o${tier}-s${v}`)
const pickImg = (material: number) => `${import.meta.env.BASE_URL}werkzeuge/pick-${material}.webp`
const glow = (tier: number) => ORES[tier].colors[3]
/** Hier trifft die Hacke den Block (Anteil der Bühne) */
const HIT = { x: 0.62, y: 0.38 }

interface Part { x: number; y: number; vx: number; vy: number; life: number; max: number; s: number; r: number; vr: number; img?: HTMLImageElement; c: string }

/** Funken und Steinsplitter auf einer Zeichenfläche über der Bühne. */
function useParticles(tier: number) {
  const ref = useRef<HTMLCanvasElement>(null)
  const parts = useRef<Part[]>([])
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const burst = (n: number, speed: number, shards: number, at = { x: 0.5, y: 0.5 }) => {
    const cv = ref.current
    if (!cv) return
    const d = Math.min(2, window.devicePixelRatio || 1)
    cv.width = cv.clientWidth * d
    cv.height = cv.clientHeight * d
    const g = cv.getContext('2d')
    if (!g) return
    // Die Zeichenfläche steht rundum 20 % über die Bühne hinaus
    const x = cv.clientWidth * (0.2 + at.x) / 1.4, y = cv.clientHeight * (0.2 + at.y) / 1.4
    const images = [0, 1].map((v) => Object.assign(new Image(), { src: shardImg(tier, v) }))
    for (let i = 0; i < n + shards; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.25 + Math.random())
      const shard = i >= n
      parts.current.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.35, life: 0, max: 0.5 + Math.random() * (shard ? 1.1 : 0.6),
        s: shard ? 16 + Math.random() * (speed > 400 ? 46 : 22) : 1.5 + Math.random() * 3, r: Math.random() * 7, vr: (Math.random() - 0.5) * 12,
        img: shard ? images[i % 2] : undefined, c: ['#ffffff', glow(tier), glow(tier), ORES[tier].colors[0]][i % 4],
      })
    }
    cancelAnimationFrame(frame.current)
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.034, (now - last) / 1000)
      last = now
      g.setTransform(d, 0, 0, d, 0, 0)
      g.clearRect(0, 0, cv.clientWidth, cv.clientHeight)
      parts.current = parts.current.filter((p) => (p.life += dt) < p.max)
      for (const p of parts.current) {
        const k = 1 - p.life / p.max
        p.vy += 820 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.r += p.vr * dt
        g.globalAlpha = Math.min(1, k * 2)
        if (p.img) {
          g.globalCompositeOperation = 'source-over'
          g.save()
          g.translate(p.x, p.y)
          g.rotate(p.r)
          if (p.img.complete) g.drawImage(p.img, -p.s / 2, -p.s / 2, p.s, p.s)
          g.restore()
        } else {
          g.globalCompositeOperation = 'lighter'
          g.strokeStyle = p.c
          g.lineWidth = p.s * k
          g.lineCap = 'round'
          g.beginPath()
          g.moveTo(p.x, p.y)
          g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035)
          g.stroke()
        }
      }
      if (parts.current.length) frame.current = requestAnimationFrame(step)
      else g.clearRect(0, 0, cv.clientWidth, cv.clientHeight)
    }
    frame.current = requestAnimationFrame(step)
  }
  return { ref, burst }
}

function HealthBar({ hits }: { hits: number }) {
  return (
    <div className="block-hp" role="progressbar" aria-label="Härte des Blocks" aria-valuemin={0} aria-valuemax={BLOCK.hits} aria-valuenow={BLOCK.hits - hits}>
      <i style={{ transform: `scaleX(${1 - hits / BLOCK.hits})` }} />
    </div>
  )
}

/** Der Block in der Mine. Antippen wackelt nur, getroffen wird er beim Training. */
export function BlockCard({ tier, hits, broken, reduce }: { tier: number; hits: number; broken: number; reduce: boolean }) {
  const [poke, setPoke] = useState(0)
  const { ref, burst } = useParticles(tier)
  const left = BLOCK.hits - hits
  return (
    <section className="card block-card" aria-label="Riesenblock" style={{ '--glow': glow(tier) } as CSSProperties}>
      <div className="card-row"><span className="eyebrow">Riesenblock</span><span className="muted">{broken === 0 ? `Dein erster: ${ORES[tier].name}` : `${broken} zerbrochen`}</span></div>
      <button type="button" className="block-stage" aria-label={`Riesenblock aus ${ORES[tier].name}, noch ${left} Sätze`} onClick={() => { setPoke((p) => p + 1); if (!reduce) burst(14, 220, 3) }}>
        <img key={poke} className={poke && !reduce ? 'poke' : ''} src={stageImg(tier, blockStage(hits))} alt="" />
        <canvas ref={ref} />
      </button>
      <HealthBar hits={hits} />
      <p className="muted">Noch <b>{left}</b> {left === 1 ? 'Satz' : 'Sätze'} bis er zerbricht. Dann gibt es eine Extra-Ladung Erz.</p>
    </section>
  )
}

/** Kleiner Block, der beim Training immer zu sehen ist. */
export function BlockStrip({ tier, hits, paused, pick, sound }: { tier: number; hits: number; paused: boolean; pick: number; sound: boolean }) {
  const left = BLOCK.hits - hits
  // Bilder und Klänge vorab laden, damit der erste Schlag nicht hinterherhinkt
  useEffect(() => {
    for (const src of [0, 1, 2, 3].map((n) => stageImg(tier, n)).concat(shardImg(tier, 0), shardImg(tier, 1), pickImg(pick))) new Image().src = src
  }, [tier, pick])
  useEffect(() => warm(sound, ['strike', 'shatter']), [sound])
  return (
    <div className="block-strip" style={{ '--glow': glow(tier) } as CSSProperties}>
      <img key={hits} src={stageImg(tier, blockStage(hits))} alt="" />
      <div>
        <span>{paused ? 'Riesenblock pausiert: mehr als dein Wochenplan' : <>Riesenblock: noch <b>{left}</b> {left === 1 ? 'Satz' : 'Sätze'}</>}</span>
        <HealthBar hits={hits} />
      </div>
    </div>
  )
}

/** Millisekunden vom Start bis zum Aufschlag, passt zu block-swing im CSS */
const IMPACT = 430

export interface BlockHitData {
  id: number
  tier: number
  /** Schläge im Block vor und nach diesem Satz */
  before: number
  after: number
  broke: boolean
  /** Material der Spitzhacke (0 Holz bis 5 Drachenglas) */
  pick: number
  title?: string
  lines: string[]
}

/** Kurzer Schlag nach einem Satz. Lässt Tippen durch und verschwindet von selbst. */
export function BlockHit({ data, reduce, sound, onDone }: { data: BlockHitData; reduce: boolean; sound: boolean; onDone: () => void }) {
  const { tier, before, after, broke } = data
  const [phase, setPhase] = useState<'swing' | 'hit' | 'broken'>(reduce ? (broke ? 'broken' : 'hit') : 'swing')
  const { ref, burst } = useParticles(tier)
  const done = useRef(onDone)
  done.current = onDone

  useEffect(() => {
    const timers: number[] = []
    const at = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms))
    // Ton genau beim Aufschlag, nicht beim Tippen
    const strike = () => {
      mineSound(sound, 'strike', { rate: 0.93 + Math.random() * 0.14 })
      if (data.title) mineSound(sound, 'vein')
    }
    if (reduce) {
      strike()
      if (broke) mineSound(sound, 'shatter')
    } else {
      at(IMPACT, () => { setPhase('hit'); strike(); burst(40, 380, 7, HIT) })
      if (broke) at(1180, () => { setPhase('broken'); burst(150, 640, 32); mineSound(sound, 'shatter') })
    }
    at(broke ? 3500 : 1900, () => done.current())
    return () => timers.forEach(clearTimeout)
    // Ein Schlag läuft genau einmal ab
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.id])

  const stage = phase === 'swing' ? blockStage(before) : broke ? 3 : blockStage(after)
  const hits = phase === 'swing' ? before : broke ? BLOCK.hits : after
  return (
    <div className={`block-hit ${phase} ${broke ? 'breaking' : ''}`} role="status" style={{ '--glow': glow(tier) } as CSSProperties}>
      <strong className="block-title">{phase === 'broken' ? 'Block zerbrochen!' : data.title ?? ''}</strong>
      <div className="block-stage">
        <img className="block-body" src={stageImg(tier, stage)} alt="" />
        <span className="block-flare" />
        <img className="block-pick" src={pickImg(data.pick)} alt="" />
        <canvas ref={ref} />
      </div>
      {phase !== 'broken' && <HealthBar hits={hits} />}
      <div className="block-lines">{data.lines.map((l) => <span key={l}>{l}</span>)}</div>
    </div>
  )
}
