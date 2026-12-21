import { DEFAULT_SETTINGS } from './settings-defaults'
import { SCHEMA_VERSION, type AppDB } from './db'

export interface BackupFile {
  app: 'workout-rpg'
  schemaVersion: number
  exportedAt: number
  tables: Record<string, unknown[]>
}

export async function buildBackup(db: AppDB, now = Date.now()): Promise<BackupFile> {
  const tables: Record<string, unknown[]> = {}
  for (const t of db.tables) tables[t.name] = await t.toArray()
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
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      await t.clear()
      const rows = file.tables[t.name]
      if (rows?.length) await t.bulkPut(rows)
    }
    if (!(await db.settings.get('main'))) await db.settings.put(DEFAULT_SETTINGS)
    if (!(await db.profile.get('main'))) await db.profile.put({ id: 'main', xp: 0, createdAt: Date.now() })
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
