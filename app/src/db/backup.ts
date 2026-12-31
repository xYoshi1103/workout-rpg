import { DEFAULT_SETTINGS } from './settings-defaults'
import { SCHEMA_VERSION, type AppDB } from './db'

export interface BackupFile {
  app: 'workout-rpg'
  schemaVersion: number
  exportedAt: number
  tables: Record<string, unknown[]>
}

const toDataUrl = (b: Blob) => new Promise<string>((ok, no) => {
  const r = new FileReader()
  r.onload = () => ok(r.result as string)
  r.onerror = () => no(r.error)
  r.readAsDataURL(b)
})
function fromDataUrl(url: string): Blob {
  const [head, data] = url.split(',')
  return new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: head.slice(5).split(';')[0] })
}

/** Körperfotos sind nur dabei, wenn du sie ausdrücklich mitsichern willst. Den Umriss findet die App danach neu. */
export async function buildBackup(db: AppDB, now = Date.now(), withPhotos = false): Promise<BackupFile> {
  const tables: Record<string, unknown[]> = {}
  for (const t of db.tables) {
    if (t.name !== 'photos') tables[t.name] = await t.toArray()
    else if (withPhotos) tables.photos = await Promise.all((await db.photos.toArray()).map(async (p) => ({ ...p, mask: undefined, image: await toDataUrl(p.image) })))
  }
  return { app: 'workout-rpg', schemaVersion: SCHEMA_VERSION, exportedAt: now, tables }
}

/** Prueft eine eingelesene Datei. Wirft eine verstaendliche deutsche Fehlermeldung. */
export function parseBackup(text: string): BackupFile {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.')
  }
  const f = raw as Partial<BackupFile> | null
  if (!f || f.app !== 'workout-rpg' || typeof f.tables !== 'object' || f.tables === null) {
    throw new Error('Das ist keine Workout-RPG-Sicherung.')
  }
  if (typeof f.schemaVersion !== 'number') throw new Error('Die Sicherung hat keine Versionsangabe.')
  if (f.schemaVersion > SCHEMA_VERSION) {
    throw new Error('Die Sicherung stammt aus einer neueren App-Version. Bitte zuerst die App aktualisieren.')
  }
  for (const [name, rows] of Object.entries(f.tables)) {
    if (!Array.isArray(rows) || rows.some((r) => typeof r !== 'object' || r === null)) {
      throw new Error(`Die Tabelle "${name}" in der Sicherung ist beschädigt.`)
    }
  }
  return f as BackupFile
}

/**
 * Ersetzt alle Daten durch die Sicherung. Alles in EINER Transaktion:
 * schlaegt etwas fehl, bleiben die alten Daten unveraendert.
 */
export async function restoreBackup(db: AppDB, file: BackupFile): Promise<void> {
  const photos = file.tables.photos?.map((p) => ({ ...(p as object), image: fromDataUrl((p as { image: string }).image) }))
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      // Sicherung ohne Fotos: die auf dem Handy bleiben
      if (t.name === 'photos' && !photos) continue
      // Sicherung von früher, als es noch keine Körperwerte gab: die eingetragenen bleiben
      if (t.name === 'body' && !file.tables.body) continue
      await t.clear()
      const rows = t.name === 'photos' ? photos : file.tables[t.name]
      if (rows?.length) await t.bulkPut(rows)
    }
    if (!(await db.settings.get('main'))) await db.settings.put(DEFAULT_SETTINGS)
    if (!(await db.profile.get('main'))) await db.profile.put({ id: 'main', xp: 0, createdAt: Date.now() })
  })
}

/** Tabellen, die zum Fortschritt gehören. Einstellungen, eigene Übungen und Vorlagen gehören nicht dazu. */
const PROGRESS_TABLES = ['workouts', 'sets', 'xpLog', 'questLog', 'achievements', 'unlocks', 'planHistory', 'goals', 'spins', 'chests', 'runs', 'mine', 'hauls', 'treasures'] as const

/**
 * Setzt zurück, in EINER Transaktion.
 * 'progress': alle Trainings, Rekorde und die Mine weg. Einstellungen, eigene Übungen, Fotos und Körperwerte bleiben.
 * 'all': wirklich alles, die App startet wieder mit der Einrichtung.
 */
export async function resetData(db: AppDB, mode: 'progress' | 'all', now = Date.now()): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    if (mode === 'all') {
      for (const t of db.tables) await t.clear()
      await db.settings.put(DEFAULT_SETTINGS)
    } else {
      for (const name of PROGRESS_TABLES) await db.table(name).clear()
      const keep = await db.settings.get('main')
      if (keep) await db.settings.put({ ...keep, lastBackupAt: null, program: undefined })
    }
    await db.profile.put({ id: 'main', xp: 0, createdAt: now })
  })
}

export function backupFileName(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `workout-rpg-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`
}

/** Faellig, wenn es Daten gibt und das letzte Backup zu lange her ist (oder nie). */
export function backupDue(lastBackupAt: number | null, hasData: boolean, remindDays: number, now = Date.now()): boolean {
  if (!hasData) return false
  if (lastBackupAt == null) return true
  return now - lastBackupAt > remindDays * 86400000
}
