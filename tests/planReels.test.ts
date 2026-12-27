import { expect, test } from 'bun:test'
import { angleInstructions, planReels } from '../src/ai/findAngles'

type Story = Parameters<typeof planReels>[0][number]

const story = (name: string, ...forms: string[]) =>
  ({ story: name, versions: forms.map((form) => ({ form })) }) as unknown as Story

const names = (stories: Story[], most: number) =>
  planReels(stories, most).map(({ story, form }) => `${story} ${form}`)

test('second versions make room for other stories', () => {
  const stories = [story('A', 'slides', 'list'), story('B', 'slides'), story('C', 'key-fact'), story('D', 'list')]
  expect(names(stories, 4)).toEqual(['A slides', 'B slides', 'C key-fact', 'D list'])
  expect(names(stories.slice(0, 3), 4)).toEqual(['A slides', 'A list', 'B slides', 'C key-fact'])
})

test('a short story is planned and cut to two Reels', () => {
  expect(names([story('A', 'slides'), story('B', 'slides'), story('C', 'list')], 2)).toEqual(['A slides', 'B slides'])
  expect(angleInstructions(2)).toContain('Plan exactly 2 Reels')
})
