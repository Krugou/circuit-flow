import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createLevel, degree, isLevel, isSolved, neighbour, opposite, par, rotateMask, sidesOf, trace,
  type Rng, type Shape,
} from '../src/game.ts'

function seeded(seed: number): Rng {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const shapes: Shape[] = ['square', 'hex']

test('neighbours are symmetric', () => {
  for (const shape of shapes) {
    const grid = { shape, cols: 5, rows: 6 }
    const sides = sidesOf(shape)
    for (let i = 0; i < 30; i++) {
      for (let d = 0; d < sides; d++) {
        const n = neighbour(grid, i, d)
        if (n >= 0) assert.equal(neighbour(grid, n, opposite(d, sides)), i)
      }
    }
  }
})

test('rotation wraps in both directions', () => {
  assert.equal(rotateMask(0b1000, 1, 4), 0b0001)
  assert.equal(rotateMask(0b0001, -1, 6), 0b100000)
  assert.equal(rotateMask(0b010110, 6, 6), 0b010110)
})

for (const shape of shapes) {
  for (const size of [4, 5, 6, 8, 10, 12]) {
    test(`${shape} ${size}x${size}: 300 levels are scrambled and solvable`, () => {
      for (let seed = 0; seed < 300; seed++) {
        const level = createLevel(shape, size, seeded(seed * 7919 + size))
        const edges = level.masks.reduce((s, m) => s + degree(m), 0) / 2
        assert.equal(edges, size * size - 1, 'solution is a spanning tree')
        assert.equal(isSolved(level), false, 'does not start solved')
        assert.ok(par(level) >= size)

        // Solve it using only legal single turns.
        const sides = sidesOf(shape)
        level.turns = level.turns.map((t, i) => {
          while (rotateMask(level.masks[i], t, sides) !== level.masks[i]) t++
          return t
        })
        assert.ok(trace(level).every((d) => d >= 0), 'every tile is powered')
        assert.ok(isSolved(level))
      }
    })
  }
}

test('saves round-trip and corrupt saves are rejected', () => {
  const level = createLevel('hex', 5, seeded(1))
  assert.ok(isLevel(JSON.parse(JSON.stringify(level))))
  assert.equal(isLevel(null), false)
  assert.equal(isLevel({ ...level, turns: [1] }), false)
  assert.equal(isLevel({ ...level, masks: level.masks.map(() => 0b1) }), false)
})
