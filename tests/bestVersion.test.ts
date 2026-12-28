import { expect, test } from 'bun:test'
import { betterOf } from '../src/server/reels/review/bestVersion'
import type { Problem } from '../src/server/reels/review/reviewOutline'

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

test('being correct counts more than a good story', () => {
  const problem = (about: Problem['about']): Problem => ({
    scene: null,
    about,
    text: '',
  })
  const boring = { name: 'boring', problems: [problem('story')] }
  const wrong = { name: 'wrong', problems: [problem('reel')] }
  const good = { name: 'good', problems: [] }
  expect([boring, wrong].reduce(betterOf).name).toBe('boring')
  expect([wrong, boring, good].reduce(betterOf).name).toBe('good')
})
