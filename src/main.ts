import '@fontsource-variable/martian-mono/wdth.css'
import './style.css'
import * as audio from './audio.ts'
import { Board } from './board.ts'
import { createLevel, par, targetCount, trace, type Level, type Shape } from './game.ts'
import { completeText, setLang, t } from './i18n.ts'
import { loadLevel, loadSettings, saveLevel, saveSettings, SIZES } from './store.ts'

const $ = <T extends Element = HTMLElement>(id: string): T =>
  document.getElementById(id) as unknown as T

const settings = loadSettings()
let level: Level
let solved = false
let lit = 0

const board = new Board($<SVGSVGElement>('board'), (index, step) => {
  if (solved) return
  level.turns[index] += step
  level.moves++
  audio.click()
  refresh(true)
  saveLevel(level)
})

function open(next: Level): void {
  level = next
  solved = false
  lit = 0
  board.mount(level)
  refresh(false)
  saveLevel(level)
}

const newLevel = (): void => open(createLevel(settings.shape, settings.size))

function refresh(played: boolean): void {
  const dist = trace(level)
  const count = targetCount(level, dist)
  board.update(dist)
  const won = count.lit === count.total
  if (won) {
    solved = true
    board.win()
    if (played) {
      settings.solved++
      saveSettings(settings)
      audio.complete()
    }
  } else if (played && count.lit > lit) {
    audio.chime(count.lit / count.total)
  }
  lit = count.lit
  $('lit').textContent = `${count.lit}/${count.total}`
  $('status').textContent = won ? completeText(level.moves) : ''
  readouts()
}

function clock(ms: number): string {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function readouts(): void {
  document.body.classList.toggle('solved', solved)
  $('level').textContent = String(settings.solved + (solved ? 0 : 1))
  $('moves').textContent = String(level.moves)
  $('par').textContent = `/${par(level)}`
  $('time').textContent = clock(level.elapsed)
  $('moves-box').hidden = !settings.moves
  $('time-box').hidden = !settings.timed
  $('next').textContent = t(solved ? 'nextCircuit' : 'newCircuit')
  $<HTMLButtonElement>('reset').disabled = level.moves === 0 || solved
}

function controls(): void {
  setLang(settings.lang)
  $('lang').textContent = settings.lang === 'fi' ? 'EN' : 'FI'
  for (const shape of ['square', 'hex'] as Shape[]) {
    $(shape).setAttribute('aria-pressed', String(settings.shape === shape))
  }
  $('size').textContent = `${settings.size}×${settings.size}`
  $<HTMLButtonElement>('smaller').disabled = settings.size === SIZES[0]
  $<HTMLButtonElement>('larger').disabled = settings.size === SIZES[SIZES.length - 1]
  $('count').setAttribute('aria-pressed', String(settings.moves))
  $('timer').setAttribute('aria-pressed', String(settings.timed))
  $('sound').setAttribute('aria-pressed', String(settings.sound))
  audio.setMuted(!settings.sound)
}

/** Apply a settings change; a new board type resumes its own saved level. */
function change(patch: Partial<typeof settings>): void {
  const swap = 'shape' in patch || 'size' in patch
  Object.assign(settings, patch)
  saveSettings(settings)
  controls()
  if (swap) {
    saveLevel(level)
    resume()
  } else {
    readouts()
  }
}

function resume(): void {
  const saved = loadLevel(settings.shape, settings.size)
  if (saved) open(saved)
  else newLevel()
}

function resize(by: number): void {
  const size = SIZES[SIZES.indexOf(settings.size) + by]
  if (size) change({ size })
}

$('square').onclick = () => settings.shape !== 'square' && change({ shape: 'square' })
$('hex').onclick = () => settings.shape !== 'hex' && change({ shape: 'hex' })
$('smaller').onclick = () => resize(-1)
$('larger').onclick = () => resize(1)
$('count').onclick = () => change({ moves: !settings.moves })
$('timer').onclick = () => change({ timed: !settings.timed })
$('sound').onclick = () => {
  change({ sound: !settings.sound })
  audio.click()
}
$('lang').onclick = () => {
  change({ lang: settings.lang === 'fi' ? 'en' : 'fi' })
  refresh(false) // Tile labels and the status line are translated too.
}
$('next').onclick = newLevel
$('reset').onclick = () =>
  open({ ...level, turns: [...level.start], moves: 0, elapsed: 0 })

// The clock only runs in timed mode, from the first move, while the tab is visible.
let last = performance.now()
setInterval(() => {
  const now = performance.now()
  const passed = now - last
  last = now
  if (!settings.timed || solved || !level.moves || document.hidden) return
  level.elapsed += Math.min(passed, 1000)
  $('time').textContent = clock(level.elapsed)
}, 250)
addEventListener('pagehide', () => saveLevel(level))
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveLevel(level)
})

controls()
resume()
