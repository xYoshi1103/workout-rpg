import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useEffect, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { ORE_BY_ID } from '../../config/mine'
import { formatMoney } from '../../game/money'
import { OreIcon } from './OreIcon'

/** Ein Erz groß ansehen. Es neigt sich mit dem Finger. */
export function OreZoom({ id, price, count, onClose }: { id: string; price: number; count: number; onClose: () => void }) {
  const ore = ORE_BY_ID[id]
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const rotateY = useSpring(useTransform(x, [-1, 1], [-32, 32]), { stiffness: 160, damping: 16 })
  const rotateX = useSpring(useTransform(y, [-1, 1], [26, -26]), { stiffness: 160, damping: 16 })
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  const move = (e: PointerEvent) => {
    x.set((e.clientX / window.innerWidth) * 2 - 1)
    y.set((e.clientY / window.innerHeight) * 2 - 1)
  }
  const rest = () => { x.set(0); y.set(0) }
  return createPortal(
    <motion.div className="ore-zoom" role="dialog" aria-modal="true" aria-label={ore.name} style={{ '--ore': ore.colors[3] } as React.CSSProperties} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onPointerMove={move} onPointerUp={rest} onPointerLeave={rest}>
      <motion.div className="ore-zoom-pic" initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}>
        <motion.div style={{ rotateX, rotateY, transformPerspective: 700 }}><OreIcon id={id} size={260} /></motion.div>
      </motion.div>
      <div>
        <h2>{ore.name}</h2>
        <p className="num">{formatMoney(count, 1)} im Lager, je {formatMoney(price)} wert</p>
        {ore.product && <p className="muted ore-zoom-product"><OreIcon id={id} size={44} glow={false} smelted />Im Schmelzofen: {ore.product}</p>}
      </div>
      <button className="btn-ghost" autoFocus onClick={onClose}>Schließen</button>
    </motion.div>,
    document.body,
  )
}
