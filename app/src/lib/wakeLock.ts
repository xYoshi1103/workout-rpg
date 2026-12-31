import { useEffect } from 'react'

/** So lange ohne Berührung bleibt der Bildschirm an. Danach darf er ausgehen, falls jemand das Beenden vergisst. */
const IDLE_MS = 20 * 60_000

/** Hält den Bildschirm an, solange die Seite offen ist. Geräte, die das nicht können, verhalten sich wie bisher. */
export function useWakeLock(): void {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let asking = false
    let gone = false
    let idle = 0
    const release = () => {
      void lock?.release().catch(() => {})
      lock = null
    }
    const keep = async () => {
      clearTimeout(idle)
      idle = window.setTimeout(release, IDLE_MS)
      if (asking || document.visibilityState !== 'visible' || (lock && !lock.released)) return
      asking = true
      try {
        const got = await navigator.wakeLock.request('screen')
        if (gone) void got.release().catch(() => {})
        else lock = got
      } catch { /* z. B. Energiesparmodus: dann eben nicht */ }
      asking = false
    }
    void keep()
    // Beim Verlassen der App gibt das Handy die Sperre selbst frei
    const back = () => void (document.visibilityState === 'visible' && keep())
    const touch = () => void keep()
    document.addEventListener('visibilitychange', back)
    window.addEventListener('pointerdown', touch)
    return () => {
      gone = true
      clearTimeout(idle)
      release()
      document.removeEventListener('visibilitychange', back)
      window.removeEventListener('pointerdown', touch)
    }
  }, [])
}
