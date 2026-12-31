import { useState } from 'react'
import { db } from '../db/db'
import { endTest, testMoney, testOre, useStock } from '../db/mine'
import { useToday } from '../db/workouts'
import { formatMoney } from '../game/money'
import { Sheet } from './Sheet'

const AMOUNTS = [1e4, 1e6, 1e9, 1e12, 1e18]

/** Geheimes Menü: Gold und Erz zum Ausprobieren, danach zurück zum echten Stand. */
export function TestMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const today = useToday()
  const stock = useStock(today)
  const mine = stock?.mine
  const [done, setDone] = useState(false)
  const give = (f: (m: number) => number) => { setDone(false); void testMoney(db, f, today) }
  return (
    <Sheet open={open} title="Testmenü" onClose={() => { setDone(false); onClose() }}>
      <div className="card-row"><span className="muted">Dein Gold</span><strong className="num">{formatMoney(mine?.money ?? 0)}</strong></div>
      <div className="card-row"><span className="muted">Erz im Lager, Wert</span><strong className="num">{formatMoney(stock?.value ?? 0)}</strong></div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {AMOUNTS.map((a) => <button key={a} className="btn-ghost" onClick={() => give((m) => m + a)}>+{formatMoney(a, 0)}</button>)}
        <button className="btn-ghost" onClick={() => give((m) => m * 1000)}>Gold mal 1.000</button>
      </div>
      <button className="btn-ghost" onClick={() => { setDone(false); void testOre(db, today) }}>Erz wie nach einem Training</button>
      <p className="muted" style={{ margin: 0, fontSize: 14 }}>
        {done
          ? 'Dein echter Stand ist wieder da.'
          : mine?.test
            ? `Testmodus läuft. Dein echter Stand mit ${formatMoney(mine.test.money)} Gold ist gemerkt, auch Ausbauten und Tiefe. Beende ihn am besten vor dem nächsten Training.`
            : 'Beim ersten Tipp merkt sich die App deinen echten Stand. Den kannst du hier jederzeit zurückholen.'}
      </p>
      {mine?.test && <button className="btn-primary" style={{ minHeight: 56 }} onClick={() => void endTest(db, today).then(setDone)}>Echten Stand zurückholen</button>}
      <button className="btn-ghost" onClick={() => { setDone(false); onClose() }}>Schließen</button>
    </Sheet>
  )
}
