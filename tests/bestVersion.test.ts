import { expect, test } from 'bun:test'
import { betterOf } from '../src/ai/bestVersion'
import type { Problem } from '../src/ai/reviewOutline'

const version = (name: string, problems: number) => ({
  name,
  problems: Array<Problem>(problems).fill({ scene: 0, about: 'scene', text: '' }),
})
const best = (...problems: number[]) =>
  problems.map((count, i) => version(`version ${i + 1}`, count)).reduce(betterOf).name

test('a correction that makes a Reel worse is not used', () => {
  expect(best(2, 2, 4)).toBe('version 2')
  expect(best(1, 3)).toBe('version 1')
  expect(best(3, 1, 0)).toBe('version 3')
})
