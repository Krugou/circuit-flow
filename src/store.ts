import { isLevel, type Level, type Shape } from './game.ts'
import { detectLang, type Lang } from './i18n.ts'

export const SIZES = [4, 5, 6, 8, 10, 12]

export interface Settings {
  shape: Shape
  size: number
  moves: boolean
  timed: boolean
  sound: boolean
  solved: number
  lang: Lang
}

const PREFIX = 'circuit-flow:'
const DEFAULTS: Omit<Settings, 'lang'> = {
  shape: 'square', size: 4, moves: true, timed: false, sound: true, solved: 0,
}

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null')
  } catch {
    return null
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Storage blocked or full: the game still plays, it just will not resume.
  }
}

export function loadSettings(): Settings {
  const s = { ...DEFAULTS, lang: detectLang(), ...(read('settings') as Partial<Settings> | null) }
  return {
    shape: s.shape === 'hex' ? 'hex' : 'square',
    size: SIZES.includes(s.size) ? s.size : DEFAULTS.size,
    moves: Boolean(s.moves),
    timed: Boolean(s.timed),
    sound: Boolean(s.sound),
    solved: Number.isInteger(s.solved) && s.solved >= 0 ? s.solved : 0,
    lang: s.lang === 'fi' ? 'fi' : 'en',
  }
}

export const saveSettings = (s: Settings): void => write('settings', s)

/** Each board type keeps its own level, so switching away never loses progress. */
export function loadLevel(shape: Shape, size: number): Level | null {
  const level = read(`level:${shape}-${size}`)
  return isLevel(level) && level.shape === shape && level.cols === size && level.rows === size
    ? level
    : null
}

export const saveLevel = (level: Level): void =>
  write(`level:${level.shape}-${level.cols}`, level)
