/**
 * REISE
 * Dein Charakter wandert mit dem Level durch Regionen. Jede neue Region gibt einen Dreh am Glücksrad.
 * Nach dem ersten Prestige bleiben alle Regionen offen.
 */
export interface Region {
  /** Ab diesem Level betreten */
  level: number
  name: string
  text: string
  color: string
}

export const REGIONS: readonly Region[] = [
  { level: 1, name: 'Startdorf', text: 'Ein Hof, ein Brunnen, die erste Hantel. Jede Reise beginnt mit einem Satz.', color: '#c6ff3d' },
  { level: 6, name: 'Kiefernwald', text: 'Harz in der Luft und gleichmäßiger Atem. Hier lernst du den Rhythmus.', color: '#4dd48a' },
  { level: 12, name: 'Steinbruch', text: 'Wer hier Gewichte bewegt, bewegt Geschichte. Die Wände halten viel aus.', color: '#c8b79a' },
  { level: 20, name: 'Nebelmoor', text: 'Man sieht nur den nächsten Schritt. Das reicht völlig.', color: '#9aa3c7' },
  { level: 30, name: 'Gebirgspass', text: 'Dünne Luft, klare Gedanken. Die Aussicht belohnt jeden Aufstieg.', color: '#7fd8ff' },
  { level: 42, name: 'Gletscherfeld', text: 'Das Eis knackt unter deinem Gewicht und hält. Du bist stärker, als du denkst.', color: '#22d3ee' },
  { level: 55, name: 'Vulkanland', text: 'Der Boden glüht. Wer hier trainiert, schmiedet sich selbst.', color: '#ff8a3d' },
  { level: 70, name: 'Wolkenreich', text: 'Unter dir ziehen Stürme vorbei. Oben ist es ruhig.', color: '#a78bfa' },
  { level: 85, name: 'Sternenpfad', text: 'Ein Weg aus Licht. Jede Stufe ist ein Training, das du nie vergessen hast.', color: '#ff7bff' },
  { level: 100, name: 'Gipfel der Titanen', text: 'Du stehst oben. Und siehst, wie weit du gekommen bist.', color: '#ffd84d' },
]
