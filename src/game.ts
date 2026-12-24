/** Pure puzzle logic: no DOM, so it can be tested directly under Node. */

export type Shape = 'square' | 'hex'

export interface Level {
  shape: Shape
  cols: number
  rows: number
  source: number
  /** Solved connection bitmask per tile. Bit d = side d, clockwise from east. */
  masks: number[]
  /** Clockwise turns each tile started with; 0 is the generated solution. */
  start: number[]
  /** Current clockwise turns. Unbounded, so the view can animate the short way. */
  turns: number[]
  moves: number
  elapsed: number
}

export type Rng = () => number

export const sidesOf = (shape: Shape): number => (shape === 'hex' ? 6 : 4)

const SQUARE_STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1]]
// Pointy-top hexes, odd rows shifted right by half a tile.
const HEX_STEPS_EVEN = [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]]
const HEX_STEPS_ODD = [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]]

type Grid = Pick<Level, 'shape' | 'cols' | 'rows'>

/** Index of the tile across side `dir`, or -1 at the board edge. */
export function neighbour(grid: Grid, index: number, dir: number): number {
  const col = index % grid.cols
  const row = Math.floor(index / grid.cols)
  const steps =
    grid.shape === 'square' ? SQUARE_STEPS : row % 2 ? HEX_STEPS_ODD : HEX_STEPS_EVEN
  const c = col + steps[dir][0]
  const r = row + steps[dir][1]
  return c < 0 || r < 0 || c >= grid.cols || r >= grid.rows ? -1 : r * grid.cols + c
}

export const opposite = (dir: number, sides: number): number => (dir + sides / 2) % sides

export function rotateMask(mask: number, turns: number, sides: number): number {
  const t = ((turns % sides) + sides) % sides
  return ((mask << t) | (mask >> (sides - t))) & ((1 << sides) - 1)
}

export function degree(mask: number): number {
  let n = 0
  for (let m = mask; m; m &= m - 1) n++
  return n
}

export const isTarget = (level: Level, i: number): boolean =>
  i !== level.source && degree(level.masks[i]) === 1

/** Distance from the source for every powered tile, -1 for dead ones. */
export function trace(level: Level): number[] {
  const sides = sidesOf(level.shape)
  const live = level.masks.map((m, i) => rotateMask(m, level.turns[i], sides))
  const dist = new Array<number>(live.length).fill(-1)
  dist[level.source] = 0
  const queue = [level.source]
  for (const at of queue) {
    for (let d = 0; d < sides; d++) {
      if (!(live[at] & (1 << d))) continue
      const next = neighbour(level, at, d)
      if (next < 0 || dist[next] >= 0) continue
      if (!(live[next] & (1 << opposite(d, sides)))) continue
      dist[next] = dist[at] + 1
      queue.push(next)
    }
  }
  return dist
}

export function targetCount(level: Level, dist: number[]): { lit: number; total: number } {
  let lit = 0
  let total = 0
  for (let i = 0; i < dist.length; i++) {
    if (!isTarget(level, i)) continue
    total++
    if (dist[i] >= 0) lit++
  }
  return { lit, total }
}

export function isSolved(level: Level): boolean {
  const { lit, total } = targetCount(level, trace(level))
  return lit === total
}

/** Fewest turns, either direction, to bring one tile back to its solved mask. */
function turnsHome(mask: number, turns: number, sides: number): number {
  for (let n = 0; n <= sides / 2; n++) {
    if (rotateMask(mask, turns + n, sides) === mask) return n
    if (rotateMask(mask, turns - n, sides) === mask) return n
  }
  return 0
}

/** Turns needed to reach the generated solution from the starting scramble. */
export function par(level: Level): number {
  const sides = sidesOf(level.shape)
  return level.masks.reduce((sum, m, i) => sum + turnsHome(m, level.start[i], sides), 0)
}

/** Grow a random spanning tree over the whole board, one tile at a time. */
function growTree(grid: Grid, rng: Rng): number[] {
  const sides = sidesOf(grid.shape)
  const size = grid.cols * grid.rows
  const masks = new Array<number>(size).fill(0)
  const seen = new Array<boolean>(size).fill(false)
  const first = Math.floor(rng() * size)
  seen[first] = true

  // Junctions are capped to keep tiles readable. If the cap ever walls off the
  // remaining tiles, it is lifted, so the tree always reaches every tile.
  let cap = grid.shape === 'hex' ? 4 : 3
  const joined = [first]
  let active = [first]
  while (joined.length < size) {
    if (!active.length) {
      cap = sides
      active = [...joined]
    }
    const pick = rng() < 0.4 ? active.length - 1 : Math.floor(rng() * active.length)
    const at = active[pick]
    const open: number[] = []
    if (degree(masks[at]) < cap) {
      for (let d = 0; d < sides; d++) {
        const n = neighbour(grid, at, d)
        if (n >= 0 && !seen[n]) open.push(d)
      }
    }
    if (!open.length) {
      active.splice(pick, 1)
      continue
    }
    const dir = open[Math.floor(rng() * open.length)]
    const next = neighbour(grid, at, dir)
    masks[at] |= 1 << dir
    masks[next] |= 1 << opposite(dir, sides)
    seen[next] = true
    joined.push(next)
    active.push(next)
  }
  return masks
}

/** The most central tile that is not a dead end. */
function pickSource(grid: Grid, masks: number[]): number {
  let best = 0
  let bestScore = Infinity
  masks.forEach((m, i) => {
    if (degree(m) < 2) return
    const dx = (i % grid.cols) - (grid.cols - 1) / 2
    const dy = Math.floor(i / grid.cols) - (grid.rows - 1) / 2
    const score = Math.hypot(dx, dy) - degree(m) * 0.4
    if (score < bestScore) {
      best = i
      bestScore = score
    }
  })
  return best
}

export function createLevel(shape: Shape, size: number, rng: Rng = Math.random): Level {
  const grid = { shape, cols: size, rows: size }
  const sides = sidesOf(shape)
  const masks = growTree(grid, rng)
  const level: Level = {
    ...grid,
    source: pickSource(grid, masks),
    masks,
    start: [],
    turns: [],
    moves: 0,
    elapsed: 0,
  }
  do {
    level.start = masks.map(() => Math.floor(rng() * sides))
    level.turns = [...level.start]
  } while (par(level) < size || isSolved(level))
  return level
}

/** Guards against corrupt or outdated saves. */
export function isLevel(value: unknown): value is Level {
  const v = value as Level | null
  if (!v || (v.shape !== 'square' && v.shape !== 'hex')) return false
  if (!Number.isInteger(v.cols) || !Number.isInteger(v.rows)) return false
  const n = v.cols * v.rows
  const ints = (a: unknown): boolean =>
    Array.isArray(a) && a.length === n && a.every((x) => Number.isInteger(x))
  if (n < 4 || !ints(v.masks) || !ints(v.start) || !ints(v.turns)) return false
  if (!Number.isInteger(v.source) || v.source < 0 || v.source >= n) return false
  if (!Number.isFinite(v.moves) || !Number.isFinite(v.elapsed)) return false
  // Turned home, every target must light up; otherwise the save is unsolvable.
  return isSolved({ ...v, turns: v.masks.map(() => 0) })
}
