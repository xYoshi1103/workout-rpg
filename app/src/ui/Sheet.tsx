import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, type ReactNode } from 'react'

/** Einfaches Bottom-Sheet. Schliesst mit Escape oder Tipp auf den Hintergrund. */
export function Sheet(props: { open: boolean; title: string; onClose: () => void; children: ReactNode; /** Nur über die eigenen Knöpfe schließbar, nicht per Tipp daneben oder Escape */ locked?: boolean }) {
  const { open, onClose, locked } = props
  useEffect(() => {
    if (!open || locked) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose, locked])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={locked ? undefined : onClose}
        >
          <motion.div
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label={props.title}
            initial={{ y: 80 }}
            animate={{ y: 0 }}
            exit={{ y: 80 }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2>{props.title}</h2>
            {props.children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
