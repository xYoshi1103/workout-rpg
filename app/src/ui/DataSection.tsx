import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { backupFileName, buildBackup, parseBackup, resetData, restoreBackup, type BackupFile } from '../db/backup'
import { db } from '../db/db'
import { ensureDefaults, updateSettings } from '../db/settings'
import type { Settings } from '../db/types'
import { Section } from './controls'
import { Sheet } from './Sheet'

/** Laedt ein JSON-Backup herunter und merkt sich den Zeitpunkt. */
export async function downloadBackup(withPhotos = false): Promise<void> {
  const file = await buildBackup(db, Date.now(), withPhotos)
  const blob = new Blob([JSON.stringify(file)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = backupFileName()
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  await updateSettings({ lastBackupAt: Date.now() })
}

export function DataSection({ s }: { s: Settings }) {
  const input = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<BackupFile | null>(null)
  const [reset, setReset] = useState<'progress' | 'all' | null>(null)
  const photos = useLiveQuery(() => db.photos.count(), []) ?? 0
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const last = s.lastBackupAt
    ? new Date(s.lastBackupAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'noch nie'

  const onFile = async (f: File | undefined) => {
    if (!f) return
    try {
      setPending(parseBackup(await f.text()))
      setMsg(null)
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Import fehlgeschlagen.' })
    }
    if (input.current) input.current.value = ''
  }

  return (
    <Section title="Deine Daten" hint="Deine Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig.">
      <div className="card">
        <div className="muted" style={{ marginBottom: 12 }}>Letzte Sicherung: <strong style={{ color: 'var(--text)' }}>{last}</strong></div>
        <div className="choices">
          <button className="btn-ghost" onClick={() => void downloadBackup().then(() => setMsg({ ok: true, text: 'Sicherung wurde heruntergeladen.' }))}>
            Sicherung speichern
          </button>
          {photos > 0 && (
            <button className="btn-ghost" onClick={() => void downloadBackup(true).then(() => setMsg({ ok: true, text: 'Sicherung mit Fotos wurde heruntergeladen.' }))}>
              Sicherung mit {photos === 1 ? 'deinem Foto' : `deinen ${photos} Fotos`} speichern
            </button>
          )}
          <button className="btn-ghost" onClick={() => input.current?.click()}>Sicherung einspielen</button>
          <input ref={input} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-label="Backup-Datei wählen" onChange={(e) => void onFile(e.target.files?.[0])} />
        </div>
        {msg && <div role="status" style={{ marginTop: 12, color: msg.ok ? 'var(--lime)' : 'var(--pink)' }}>{msg.text}</div>}
      </div>

      <div className="card">
        <div style={{ fontWeight: 600, marginBottom: 4 }}>Zurücksetzen</div>
        <div className="muted" style={{ marginBottom: 12, fontSize: 14 }}>
          Das kann nicht rückgängig gemacht werden. Speichere vorher eine Sicherung, wenn du den Stand behalten willst.
        </div>
        <div className="choices">
          <button className="btn-ghost" onClick={() => setReset('progress')}>Fortschritt zurücksetzen</button>
          <button className="btn-ghost" onClick={() => setReset('all')}>Alles zurücksetzen</button>
        </div>
      </div>

      <Sheet open={reset !== null} title={reset === 'all' ? 'Wirklich alles löschen?' : 'Fortschritt löschen?'} onClose={() => setReset(null)}>
        <p className="muted" style={{ margin: 0 }}>
          {reset === 'all'
            ? 'Alle Trainings, Rekorde, Fotos, Körperwerte, die Mine, eigene Übungen und Einstellungen werden gelöscht. Die App startet danach wieder mit der Einrichtung.'
            : 'Alle Trainings, Rekorde und deine Mine werden gelöscht, dein Programm endet. Fotos, Körperwerte, Einstellungen und eigene Übungen bleiben.'}
        </p>
        <button
          className="btn-primary"
          style={{ minHeight: 56 }}
          onClick={async () => {
            if (!reset) return
            await resetData(db, reset)
            await ensureDefaults()
            setMsg({ ok: true, text: reset === 'all' ? 'Alles zurückgesetzt.' : 'Fortschritt zurückgesetzt.' })
            setReset(null)
          }}
        >
          {reset === 'all' ? 'Ja, alles löschen' : 'Ja, Fortschritt löschen'}
        </button>
        <button className="btn-ghost" onClick={() => setReset(null)}>Abbrechen</button>
      </Sheet>

      <Sheet open={!!pending} title="Sicherung einspielen?" onClose={() => setPending(null)}>
        <p className="muted" style={{ margin: 0 }}>
          Sicherung vom {pending ? new Date(pending.exportedAt).toLocaleDateString('de-DE') : ''} mit{' '}
          {pending?.tables.workouts?.length ?? 0} Trainings{pending?.tables.photos ? ` und ${pending.tables.photos.length} Fotos` : ''}. Alle aktuellen Daten auf diesem Gerät werden ersetzt.
          Speichere vorher eine Sicherung, falls du den jetzigen Stand behalten willst.
        </p>
        <button
          className="btn-primary"
          style={{ minHeight: 56 }}
          onClick={async () => {
            try {
              if (pending) await restoreBackup(db, pending)
              await ensureDefaults() // ältere Sicherungen ergänzen
              setMsg({ ok: true, text: 'Sicherung eingespielt.' })
            } catch {
              setMsg({ ok: false, text: 'Import fehlgeschlagen. Deine bisherigen Daten sind unverändert.' })
            }
            setPending(null)
          }}
        >
          Daten ersetzen
        </button>
        <button className="btn-ghost" onClick={() => setPending(null)}>Abbrechen</button>
      </Sheet>
    </Section>
  )
}
