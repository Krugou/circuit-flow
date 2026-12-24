import { degree, isTarget, neighbour, sidesOf, type Level } from './game.ts'

const NS = 'http://www.w3.org/2000/svg'
const HEX_R = 100 / Math.sqrt(3) // Corner radius of a hex 100 units wide.
const NODE_R = 17

type Attrs = Record<string, string | number>

function el(name: string, attrs: Attrs, parent?: Element): SVGElement {
  const node = document.createElementNS(NS, name)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
  parent?.append(node)
  return node
}

function centre(level: Level, i: number): [number, number] {
  const c = i % level.cols
  const r = Math.floor(i / level.cols)
  return level.shape === 'square'
    ? [c * 100 + 50, r * 100 + 50]
    : [(c + (r % 2) / 2) * 100 + 50, r * HEX_R * 1.5 + HEX_R]
}

const HEX_PLATE = Array.from({ length: 6 }, (_, k) => {
  const a = ((k * 60 + 30) * Math.PI) / 180
  return `${(Math.cos(a) * (HEX_R - 3)).toFixed(2)},${(Math.sin(a) * (HEX_R - 3)).toFixed(2)}`
}).join(' ')

/** One path per tile, so the translucent glow strokes never double up. */
function tracePath(mask: number, sides: number, target: boolean): string {
  const at = (d: number, r: number): string => {
    const a = (d * 2 * Math.PI) / sides
    return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`
  }
  const ends: number[] = []
  for (let d = 0; d < sides; d++) if (mask & (1 << d)) ends.push(d)
  // 50.4 rather than 50 hides the antialiasing seam between tiles.
  if (target) return `M${at(ends[0], 50.4)}L${at(ends[0], NODE_R)}`
  if (ends.length === 2) return `M${at(ends[0], 50.4)}Q0 0 ${at(ends[1], 50.4)}`
  return ends.map((d) => `M${at(d, 50.4)}L0 0`).join('')
}

export class Board {
  private svg: SVGSVGElement
  private tiles: SVGElement[] = []
  private rotors: SVGElement[] = []
  private level!: Level
  private focus = 0
  private onTurn: (index: number, step: 1 | -1) => void

  constructor(svg: SVGSVGElement, onTurn: (index: number, step: 1 | -1) => void) {
    this.svg = svg
    this.onTurn = onTurn
    this.listen()
  }

  /** Rebuild the board for a new level. */
  mount(level: Level): void {
    this.level = level
    const { cols, rows, shape } = level
    const w = shape === 'square' ? cols * 100 : cols * 100 + 50
    const h = shape === 'square' ? rows * 100 : (rows - 1) * HEX_R * 1.5 + HEX_R * 2
    this.svg.setAttribute('viewBox', `-3 -3 ${w + 6} ${h + 6}`)
    this.svg.style.maxWidth = `${w * 1.5}px`
    this.svg.style.maxHeight = `${h * 1.5}px`
    this.svg.classList.remove('won')
    this.svg.replaceChildren()
    this.tiles = []
    this.rotors = []
    this.focus = level.source

    // Plates sit in their own layer so they never cover a neighbour's glow.
    const plates = el('g', { class: 'plates' }, this.svg)
    const layer = el('g', {}, this.svg)
    const sides = sidesOf(shape)

    level.masks.forEach((mask, i) => {
      const [x, y] = centre(level, i)
      const place = `translate(${x.toFixed(2)} ${y.toFixed(2)})`
      const plate = (cls: string, parent: Element, extra: Attrs = {}): SVGElement =>
        shape === 'square'
          ? el('rect', { class: cls, x: -47.5, y: -47.5, width: 95, height: 95, ...extra }, parent)
          : el('polygon', { class: cls, points: HEX_PLATE, ...extra }, parent)
      plate('plate', plates, { transform: place })

      const target = isTarget(level, i)
      const kind = i === level.source ? 'source' : target ? 'target' : 'wire'
      const tile = el('g', {
        class: `tile ${kind}`, transform: place, role: 'button', 'data-i': i,
        tabindex: i === this.focus ? 0 : -1,
      }, layer)
      plate('hit', tile)
      const press = el('g', { class: 'press' }, tile)
      const rotor = el('g', { class: 'rotor' }, press)
      const d = tracePath(mask, sides, target)
      if (target) el('circle', { class: 'aura', r: NODE_R + 9 }, rotor)
      for (const cls of ['halo wide', 'halo', 'core']) el('path', { class: cls, d }, rotor)
      if (kind === 'wire' && degree(mask) > 2) el('circle', { class: 'hub', r: 9 }, rotor)
      if (target) el('circle', { class: 'bulb', r: NODE_R - 3 }, rotor)
      if (kind === 'source') {
        el('rect', { class: 'aura', x: -29, y: -29, width: 58, height: 58 }, press)
        el('rect', { class: 'block', x: -20, y: -20, width: 40, height: 40 }, press)
        el('path', { class: 'bolt', d: 'M3 -13L-8 3H-1L-3 13L8 -3H1Z' }, press)
      }
      this.tiles.push(tile)
      this.rotors.push(rotor)
    })
  }

  /** Reflect turns and power. `dist` is the step count from the source, or -1. */
  update(dist: number[]): void {
    const unit = 360 / sidesOf(this.level.shape)
    const names = { source: 'power source', target: 'target', wire: 'wire' }
    this.tiles.forEach((tile, i) => {
      this.rotors[i].style.transform = `rotate(${this.level.turns[i] * unit}deg)`
      const on = dist[i] >= 0
      // Current visibly runs outwards; the cap keeps big boards snappy.
      tile.style.setProperty('--d', `${on ? 60 + Math.min(dist[i] * 16, 340) : 0}ms`)
      tile.classList.toggle('on', on)
      const kind = i === this.level.source ? 'source' : isTarget(this.level, i) ? 'target' : 'wire'
      const row = Math.floor(i / this.level.cols) + 1
      tile.setAttribute(
        'aria-label',
        `Row ${row}, column ${(i % this.level.cols) + 1}: ${names[kind]}, ${on ? 'powered' : 'no power'}`,
      )
    })
  }

  win(): void {
    this.svg.classList.add('won')
  }

  private listen(): void {
    const indexOf = (e: Event): number => {
      const tile = (e.target as Element).closest<SVGElement>('.tile')
      return tile ? Number(tile.dataset.i) : -1
    }
    let hold = 0
    let held = false
    let touch = false

    // Touch has no right button, so a long press turns the tile backwards.
    this.svg.addEventListener('pointerdown', (e) => {
      const i = indexOf(e)
      clearTimeout(hold)
      held = false
      touch = e.pointerType !== 'mouse'
      if (i < 0 || !touch) return
      hold = window.setTimeout(() => {
        held = true
        this.turn(i, -1)
      }, 380)
    })
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
      this.svg.addEventListener(type, () => clearTimeout(hold))
    }
    this.svg.addEventListener('click', (e) => {
      const i = indexOf(e)
      if (i >= 0 && !held) this.turn(i, e.shiftKey ? -1 : 1)
      held = false
    })
    this.svg.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      const i = indexOf(e)
      if (i >= 0 && !touch) this.turn(i, -1)
    })
    this.svg.addEventListener('keydown', (e) => {
      const i = indexOf(e)
      if (i < 0 || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        this.turn(i, e.shiftKey ? -1 : 1)
        return
      }
      const to = this.step(i, e.key)
      if (to === null) return
      e.preventDefault()
      if (to >= 0) {
        this.setFocus(to)
        this.tiles[to].focus()
      }
    })
  }

  private step(i: number, key: string): number | null {
    const { cols, masks } = this.level
    switch (key) {
      case 'ArrowRight': return neighbour(this.level, i, 0)
      case 'ArrowLeft': return neighbour(this.level, i, sidesOf(this.level.shape) / 2)
      case 'ArrowDown': return i + cols < masks.length ? i + cols : -1
      case 'ArrowUp': return i - cols
      default: return null
    }
  }

  private setFocus(i: number): void {
    this.tiles[this.focus].setAttribute('tabindex', '-1')
    this.tiles[i].setAttribute('tabindex', '0')
    this.focus = i
  }

  private turn(i: number, step: 1 | -1): void {
    this.setFocus(i)
    this.onTurn(i, step)
  }
}
