import type { MuscleId } from '../config/muscles'
import type { BodyMap } from '../game/bodyMap'

type Part = [MuscleId | null, string]

export const HEAD = 'M100 4C113 4 118 14 117 26C116 38 109 46 100 48C91 46 84 38 83 26C82 14 87 4 100 4Z'
const FOREARM: Part = [null, 'M162 156C169 161 177 159 182 157C192 174 191 198 185 218L172 218C166 198 160 176 162 156Z']
const FOOT: Part = [null, 'M131 428L143 428C149 434 153 440 152 446L129 446Z']

/** Rechte Körperhälfte, die linke ist gespiegelt. */
const FRONT: Part[] = [
  [null, 'M111 44C117 55 130 60 147 63L111 68Z'],
  ['schultern', 'M147 63C168 61 178 78 176 100C173 113 164 117 158 111C153 98 147 84 139 71Z'],
  ['brust', 'M102 71L138 71C148 85 154 100 151 111C142 125 117 127 102 116Z'],
  ['bizeps', 'M160 117C169 116 174 110 176 104C182 121 182 140 176 153C167 155 160 146 157 131Z'],
  ['trizeps', 'M178 102C190 117 192 139 181 156C185 138 184 120 178 102Z'],
  FOREARM,
  [null, 'M152 116C157 124 156 140 149 162L142 153C147 139 149 128 152 116Z'],
  ['bauch', 'M102 122L119 126 120 142 102 142ZM102 145L120 145 120 163 102 163ZM102 166L120 166 119 185 102 187ZM102 190L119 188C118 206 111 222 102 230Z'],
  ['bauch', 'M123 127C133 127 142 123 148 117C147 140 139 158 142 188L122 212Z'],
  ['quads', 'M143 192C158 220 162 268 151 316L139 320C138 286 133 250 121 217Z'],
  ['quads', 'M118 221C129 252 135 288 135 321L124 315C112 290 105 262 104 237Z'],
  [null, 'M125 320C132 325 143 325 150 321C151 330 149 338 146 343L129 343C126 337 124 328 125 320Z'],
  ['waden', 'M128 347L138 349L138 424L133 424C127 400 122 372 128 347Z'],
  ['waden', 'M141 349L147 346C156 370 152 398 142 424L141 424Z'],
  FOOT,
]
const BACK: Part[] = [
  ['ruecken', 'M101 48C110 50 126 58 143 63L125 83L101 134Z'],
  ['schultern', 'M147 63C168 61 178 78 176 100C172 112 164 114 157 107C151 96 142 87 129 83Z'],
  ['ruecken', 'M126 87C140 88 150 97 155 109C146 118 134 119 122 114L109 122Z'],
  ['trizeps', 'M158 113C167 115 173 110 176 104C185 121 185 141 177 156C167 156 160 146 157 131Z'],
  FOREARM,
  ['ruecken', 'M107 126L122 118C135 123 147 121 154 114C156 138 147 164 133 187L107 203C104 178 104 150 107 126Z'],
  [null, 'M101 142C103 164 103 186 105 206L136 189C138 194 139 197 140 199C129 209 114 215 101 218Z'],
  ['po', 'M101 222C114 218 129 212 141 202C155 218 157 240 148 256C133 266 114 264 101 255Z'],
  ['hams', 'M103 261C110 265 118 267 125 267C131 294 133 322 131 346L126 346C116 320 107 292 103 261Z'],
  ['hams', 'M128 267C136 267 143 264 149 260C155 290 151 320 143 345L134 347C136 320 134 294 128 267Z'],
  ['waden', 'M128 351L136 352L137 424L133 424C125 400 121 374 128 351Z'],
  ['waden', 'M139 352L144 349C156 372 152 398 142 424L140 424Z'],
  FOOT,
]

export const VIEW = { upper: '4 0 192 290', legs: '30 172 140 278' }

/** Formen einer Körperhälfte, für die Figur und das Workout-Bild */
export const halfParts = (map: BodyMap) => (map.side === 'front' ? FRONT : BACK).map(([m, d]) => ({ heat: m ? map.heat[m] : undefined, d }))

/** Muskelfigur: trainierte Muskeln leuchten, mithelfende schwächer. */
export function BodyFigure({ map, className }: { map: BodyMap; className?: string }) {
  const half = (map.side === 'front' ? FRONT : BACK).map(([m, d], i) => <path key={i} className={(m && map.heat[m]) || undefined} d={d} />)
  return (
    <svg className={`body-fig ${map.crop} ${className ?? ''}`} viewBox={VIEW[map.crop]} aria-hidden="true">
      <path d={HEAD} />
      <g>{half}</g>
      <g transform="translate(200 0) scale(-1 1)">{half}</g>
    </svg>
  )
}
